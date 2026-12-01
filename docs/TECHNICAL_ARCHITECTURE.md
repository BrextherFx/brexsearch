# Technical Architecture: `Search.app` (`Search.dmg`)

## 1. High-Level Stack & Runtime Characteristics
- **Language & Paradigm:** Native **Swift 6.2** (compiled with Xcode `27.2`, macOS SDK `27.2`, deployment target `macOS 14.0+`, ARM64 only) with thin Objective-C runtime interoperability (`_TtC6Search*` classes, `NSObject` delegates, method swizzling/sel calls).
- **UI Layer:** Hybrid **SwiftUI + AppKit**:
  - AppKit owns top-level window lifecycle (`NSWindow`, `NSPanel`, `NSTitlebarAccessoryViewController`), custom window drag/traffic-light layout (`DragStrip`, `Lights`), `NSMenu` / context menus, `NSTextField` address editor (`WebsiteAddressField`), `NSGlassEffectView` / `NSVisualEffectView`, `CALayer` / `CASpringAnimation` (`FoldFrames`, `LensMotion`), and `CFRunLoopObserver` / `CVDisplayLink`-style frame pacing (`PaceFrames`).
  - SwiftUI renders panels, sidebars, settings pages, omnibox lists, cards, and overlays (`@Observable` / `Observation` framework + `Combine`).
- **Browser Engine:** System **Apple WebKit** (`WKWebView`, `WKWebsiteDataStore`, `WKContentRuleListStore`, `WKUserContentController`, `WKWebExtension*` on macOS 15.4+).
  - *Important:* Search deliberately uses the OS-bundled WebKit engine rather than shipping Chromium/Blink, keeping the app binary ~14.6 MB (and DMG ~8.1 MB).
  - Relies on both public WebKit APIs and private WebKit selectors/C SPIs (see §3).

---

## 2. Dynamic Framework Dependencies (43 Observed `LC_LOAD_DYLIB` / `LC_LOAD_WEAK_DYLIB` Entries)

| Category | Frameworks / Libraries | Purpose in `Search.app` |
|---|---|---|
| **UI & Rendering** | `AppKit`, `SwiftUI`, `QuartzCore`, `CoreGraphics`, `ImageIO`, `Symbols` | Windows, SwiftUI views, CoreAnimation layers, image decoding/thumbnails, SF Symbols |
| **Web Engine** | `WebKit`, `libswiftWebKit` | `WKWebView` tabs, JS injection (`WKUserScript`), `WKContentRuleList`, `WKWebExtension*`, private WebKit notification/geolocation SPIs |
| **Security & Auth** | `Security`, `SecurityInterface`, `LocalAuthentication`, `AuthenticationServices`, `CryptoKit` | Keychain (`SecItem*`), Touch ID (`LAContext`), WebAuthn/Passkeys (`ASAuthorizationController`), code signature verification (`SecCode*`), AES-GCM/HMAC/SHA256/PBKDF2 (`CommonCrypto` + `CryptoKit`), cert trust UI (`SFCertificatePanel`) |
| **Sync & Cloud** | `CloudKit` | End-to-end encrypted sync (`iCloud.com.officecommun.search`) via `CKContainer` / `CKRecord` / `CKDatabase` |
| **Networking** | `Network`, `CFNetwork`, `SystemConfiguration` | Reachability (`NWPathMonitor` via `Network`), proxy/DNS handling, `_CFHostIsDomainTopLevel`, computer name (`SCDynamicStoreCopyComputerName`) |
| **OS Integrations** | `UserNotifications`, `Contacts`, `CoreLocation`, `Carbon`, `IOKit` | Site notifications (`UNUserNotificationCenter`), MeCard autofill (`CNContactStore`), Geolocation (`CLLocationManager`), Global Hotkey (`RegisterEventHotKey` + `UCKeyTranslate`), Sleep/Power/Hardware model (`IOPMAssertion*`, `IOPS*`, `IOPlatformExpertDevice`) |
| **AI & Language** | `NaturalLanguage`, `Translation` *(weak)*, `_Translation_SwiftUI` *(weak)* | On-device language detection & translation (macOS 15+) |
| **Data & Compression** | `libsqlite3`, `libcompression`, `libswiftCompression` *(weak)* | Reading imported Chromium/Firefox/Orion/Zen SQLite DBs & local `favicons.sqlite`, LZ4 decompression (`jsonlz4` Firefox/Zen sessions) |
| **Concurrency & Foundation** | `Foundation`, `Combine`, `Observation`, `CoreServices`, `libswift_Concurrency`, `libswiftos` | Async/await actors, file coordination, `os_log`, quarantine attributes (`kLSQuarantine*`) |

---

## 3. WebKit SPI & Injected JavaScript Engine Architecture

Search uses **WKContentWorld** isolation (`isolatedWorld` vs page world) and injects extensive built-in JavaScript modules into web pages:

1. **Private WebKit Selectors & C Functions Observed:**
   - Notifications: `WKPageGetContext`, `WKContextGetNotificationManager`, `WKNotificationManagerSetProvider`, `_processPersistentNotificationClick:completionHandler:`
   - Geolocation: `WKContextGetGeolocationManager`, `WKGeolocationManagerSetProvider`, `WKGeolocationPositionCreate_b`
   - Capture/Media: `_displayCaptureState`, `_setDisplayCaptureState:completionHandler:`, `_setAllowsPictureInPictureMediaPlayback:`, `_setPageMuted:`, `_requestActiveNowPlayingSessionInfo:`
   - Page behavior/UI: `_setRubberBandingEnabled:`, `_setBackspaceKeyNavigationEnabled:`, `_setAutoplayPolicy:`, `_setDeveloperExtrasEnabled:`, `_setCookieAcceptPolicy:completionHandler:`, `_setResourceLoadStatisticsEnabled:`, `_setWindowOcclusionDetectionEnabled:`, `_isDisplayingPDF`, `_pageRefForTransitionToWKWebView`, `_printOperationWithPrintInfo:forFrame:`
   - Process/Metrics: `_webProcessIdentifier`, `_gpuProcessIdentifier`, `_networkProcessIdentifier`
   - WebExtension: `_setContentSecurityPolicyModeForExtension:`, `_backgroundWebView`
2. **Embedded JavaScript Subsystems (Observed in `__TEXT,__cstring`):**
   - `ExtensionShims.swift` (~224 KB + ~71 KB): Chrome MV3 runtime polyfill (`search-shim.js`, `search-guard.js`, `search-shim-content.js`) bridging WebKit gaps for Chrome extensions.
   - `Forms.swift` (~55.7 KB): `__officeForms` isolated-world detector for passwords, usernames, 1-character OTP boxes, passkey autofill, and Contacts MeCard form filling; protects secret fields in `__searchSecrets` `WeakSet`.
   - `Dusk.swift` (~62 KB): `__officeDusk` luminance-aware page darkener.
   - `PageFind.swift` (~28 KB): `__searchPageFindState_v2` multi-frame/shadow-DOM text finder + highlight painter.
   - `PageHands.swift` (~37 KB): Agent DOM snapshot (`read_page`) & element interaction (`click`/`focus`/`set`/`submit`/`scroll`) with strict password/file-input redaction.
   - `Curtain.swift` (~23 KB): `__officeVeil` interactive DOM element hider/mover/resizer + mutation guard.
   - `Float.swift` (~15 KB): `__officeFloat*` video/cover isolator, aspect-ratio scaler, & mutation defender.
   - `Snap.swift` (~11 KB): `__officeCapture` shadow-DOM area/element/whole-page screenshot overlay.
   - `Translate.swift` (~10.7 KB): `__searchTr` DOM text collector & replacer.
   - `MeetPiP.swift` (~8.2 KB): `documentPictureInPicture` polyfill & selective Chrome UA spoof for Google Meet.
   - `AIPage.swift` (~6.2 KB): Visible-prose article extractor + anti-hidden-text filter.
   - `YouTubeAds.swift` (~8.3 KB): `fetch` / `XHR` / JSON ad-break stripper for YouTube.
   - Plus small scripts for: `AutoScroll` (middle-click scroll badge), `VideoKeys`, `LinkBubble` (`mouseover`), `Forms` drafts (`__officeDrafts`), `Media` tracking (`__officeMedia`), `ScrollRelay`, `Favicons` link discovery, and `DevTools` Web Inspector skin CSS (`search-inspector-skin`).

---

## 4. Storage, IPC & Network Architecture

### 4.1 Local Storage Artifacts (Observed Filenames & Stores)
- **JSON State Files** (persisted via `Foundation` `JSONEncoder`/`JSONDecoder` with atomic `.writing`/rename):
  - `profiles.json`, `spaces.json`, `session.json`, `windows.json`, `settings.json`
  - `pins.json`, `pin-folders.json`, `bookmarks.json`, `archive.json`, `downloads.json`
  - `hidden.json` (`Curtain` element veils), `styles.json` (`SiteStyles`), `pages.json`, `search-sites.json`
  - `installed.json` (extensions), `icloud.json` (sync ledger), `*-named.json`
- **SQLite Databases:**
  - `favicons.sqlite` (site icon cache, light/dark variants)
  - Read-only importer queries against Chrome (`History`, `Bookmarks`, `Login Data`, `Favicons`), Firefox/Zen (`places.sqlite`, `favicons.sqlite`, `key4.db`), Safari (`History.db`), and Dia/Ardia/Orion SQLite schemas.
- **OS Credential Storage (`Vault.swift` / `KeychainVault`):**
  - macOS Keychain (`kSecUseDataProtectionKeychain`, `kSecClassInternetPassword` for site logins, `kSecClassGenericPassword` for AI keys `com.officecommun.search.ai`, proxy password `com.officecommun.search.proxy`, remembered agents `com.officecommun.search.agents.trusted`).
- **Preferences (`Prefs.swift`):**
  - `NSUserDefaults` backed + file watcher (`fileWatch`), synced selectively via `SyncSettings` / `SharedSettings`.

### 4.2 Local IPC Channels
1. **Coding Agent Socket (`agent.sock`):** Unix domain socket (`socket`, `bind`, `listen`, `accept`, `getpeereid`) speaking newline-delimited JSON; authenticates calling client via `SecCodeCopyGuestWithAttributes` + team/bundle ID check; documented invocation: `claude mcp add search -- /path/to/Search/search-mcp`.
2. **Test Bench Socket (`bench.sock`):** Unix domain socket (`com.officecommun.search.bench`) active only under `--test`.
3. **Extension Native Messaging (`HostPipe`):** Spawns native messaging hosts via `posix_spawn` + stdin/stdout pipes using standard 32-bit LE length-prefixed JSON (1 MB message limit enforced, matching Chrome), scanning Chrome/Chromium/Edge/Brave/Arc/Vivaldi/Opera `NativeMessagingHosts` manifests.
4. **Local AI Subprocess (`AIEngine`):** Spawns `search-ai-engine` with `responsibility_spawnattrs_setdisclaim` over stdin/stdout pipes.
5. **Apple Passwords Helper (`ApplePasswords`):** Spawns `/System/[Cryptexes/App/]System/Library/CoreServices/PasswordManagerBrowserExtensionHelper.app` and authenticates via SRP-6a (`SRPClient` using 2048-bit RFC 5054 group prime, `CryptoKit` / `CCHmac`).
6. **AppleScript (`Search.sdef`):** Read-only `NSAppleEventManager` scripting dictionary (`window`, `tab`, `URL`, `name`, `current tab`, `space`, `profile`, `count`).

### 4.3 Observed External Network Endpoints
| Endpoint | Purpose |
|---|---|
| `https://officecommun.com/search/appcast.json` | Update manifest (`version`, `build`, `archive`, `dmg`, `sha256`, `dmgSha256`, `notes`, `minimumSystemVersion`) + likely DevTools/AI engine offers |
| `https://officecommun.com/search/ai/callback` | OpenRouter OAuth PKCE redirect callback |
| `https://searchbrowser.app/api/` | Newsletter & Search for iPhone beta email opt-in |
| `https://clients2.google.com/service/update2/crx` | Chrome Web Store CRX3 extension download & update checks |
| Search & Suggest URLs | Google, DuckDuckGo, Bing, Ecosia, Startpage, Kagi, Brave, Qwant + 14 default `SiteSearch` engines |
| AI Providers | `api.anthropic.com/v1/`, `api.openai.com/v1/`, `generativelanguage.googleapis.com/v1beta/`, `openrouter.ai/api/v1/`, `127.0.0.1:11434/v1/`, `127.0.0.1:1234/v1/` |
| Model Download | `https://huggingface.co/unsloth/Qwen3-1.7B-GGUF/resolve/.../Qwen3-1.7B-Q4_K_M.gguf` |
| Webmail Compose | Gmail, Outlook Live, Fastmail, Proton Mail |

---

## 5. macOS-Specific vs. Windows-Portable Components

| Subsystem | macOS Implementation | Windows 10/11 Port Strategy |
|---|---|---|
| **UI Framework** | SwiftUI + AppKit + `NSGlassEffectView` | **WinUI 3 (Windows App SDK)** + Mica/Acrylic Backdrop (`MicaController` / `DesktopAcrylicController`) + custom XAML styling |
| **Rendering Engine** | `WKWebView` (Apple WebKit) | **Microsoft Edge WebView2** (`CoreWebView2` — supports multi-profile `CoreWebView2Profile`, `AddScriptToExecuteOnDocumentCreatedAsync`, `WebResourceRequested`, CDP `Page.captureScreenshot`, `TrySuspendAsync`) |
| **Credential & Secret Vault** | macOS Keychain + Touch ID (`LAContext`) | **Windows Credential Manager / DPAPI + SQLite** + **Windows Hello** (`UserConsentVerifier`) |
| **Passkeys (WebAuthn)** | `ASAuthorizationController` + `search-prf` | **WebView2 native WebAuthn** (automatically delegates to Windows Hello / FIDO2 security keys) |
| **Spaces Cookie Isolation** | Per-space `WKWebsiteDataStore` | Per-space `CoreWebView2Profile` (`CustomDataFolder` / profile name) |
| **Ad Blocker / Dusk / Curtain / Boosts / Meet PiP / PageFind / Float JS** | Injected `WKUserScript` / CSS | **Directly reusable!** Same JS/CSS logic via `CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync` & `ExecuteScriptAsync` |
| **Global Launcher Hotkey** | Carbon `RegisterEventHotKey` | Win32 `RegisterHotKey` + global low-level hook/hotkey listener |
| **Screenshots in Downloads** | `com.apple.screencapture` folder watch | `FileSystemWatcher` on `%UserProfile%\Pictures\Screenshots` |
| **Agent IPC (`agent.sock`)** | Unix domain socket + Apple `SecCode` | Windows **Named Pipe** (or Win32 `AF_UNIX`) + **Authenticode / Process Path** trust verification |
| **Browser Importers** | macOS `~/Library/Application Support/...` + Keychain Safe Storage | Windows `%LocalAppData%` / `%AppData%` profiles + DPAPI/App-Bound decryption or CSV/HTML/JSON import |
| **iCloud Sync & Handoff & Apple Passwords Helper & AppleScript** | CloudKit, `NSUserActivity`, Apple helper app, `.sdef` | **macOS-only (cannot run on Windows):** Replace iCloud Sync with **Folder Sync** (OneDrive/Dropbox/Syncthing compatible JSON format) + optional open cloud backend; omit Apple Passwords helper & Handoff; optionally expose Windows URI / CLI / UIA automation instead of `.sdef`. |
| **On-Device Translation** | macOS 15 `Translation.framework` | **Platform difference:** No equivalent offline multi-language WinRT API; requires local/remote translation backend or explicit omission. |
| **Chrome Web Extensions (`.crx`)** | `WKWebExtensionController` + 224 KB JS shim | **Critical Architectural Decision (Phase 2):** WebView2 does **not** expose full `chrome.*` MV3 extension APIs (popups, `webRequest`, `declarativeNetRequest`, sidePanel, offscreen) like `WKWebExtensionController`. Requires either **CefSharp / CEF** or scoped/partial WebView2 extension support. |
