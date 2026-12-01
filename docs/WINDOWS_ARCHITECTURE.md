# BrexSearch — Native Rust Windows Architecture (`Search.app` → Windows 10/11 x64)

## 1. Why Rust + Direct Win32 + WebView2 COM

Following the complete REA of `Search.dmg` (`Search.app` v1.0.22, ARM64 SwiftUI/AppKit + WebKit) and lessons from the initial managed WinUI 3 prototype, **BrexSearch** is architected as a **100% native Rust (`edition = "2021"`, `x86_64-pc-windows-msvc`)** desktop browser:

| Criterion | WinUI 3 / .NET 8 | BrexSearch (Rust + Win32 + `webview2-com`) |
|---|---|---|
| **Stability & Lifecycle** | Susceptible to `CoreMessagingXP.dll` `0xc000027b` COM/XAML dispatcher re-entrancy crashes on modal close/WebView teardown | Deterministic RAII ownership (`Drop`), direct Win32 `WM_CLOSE`/`WM_DESTROY` lifecycle, **zero XAML/CoreMessagingXP runtime** |
| **Distribution Footprint** | ~45 MB compressed / ~163 MB unpacked (self-contained .NET + WinAppSDK) | **< 12 MB single native binary** + bundled `WebView2Loader.dll` |
| **Startup Latency** | CLR JIT + WinAppSDK XAML initialization | Native code, instant HWND creation + parallel WebView2 initialization |
| **Browser Engine** | Edge WebView2 (`ICoreWebView2`) | **Direct `webview2-com 0.39.1` COM bindings** to `ICoreWebView2` / `ICoreWebView2Environment` / `ICoreWebView2Profile` |
| **WebView2 Per-Space Isolation** | `CoreWebView2ControllerOptions` | Direct `ICoreWebView2Environment10::CreateCoreWebView2ControllerWithOptions` + `SetProfileName` + `SetIsInPrivateModeEnabled` |
| **Memory & Security** | Garbage-collected managed heap | Zero GC pauses, compile-time ownership safety, Windows DPAPI (`CryptProtectData`), Win32 `WinVerifyTrust`, `rusqlite` bundled SQLite |

---

## 2. Technology Stack & Workspace Crates

```text
BrexSearch/
├── Cargo.toml
├── crates/
│   ├── brex_core/        # Pure domain logic (models, OKLab, OmniboxRanker, Shield, Security, Parsers)
│   ├── brex_data/        # Atomic JSON stores, DPAPI Vault, SQLite FaviconDB, Multi-browser Importers
│   ├── brex_services/    # Tokio async services (AI SSE client, Live RSS poller, CRX3 extensions, Folder Sync, Tab Lifecycle, Appcast updater)
│   ├── brex_win/         # Native Win32/OS modules (DPAPI, Windows Hello, GlobalHotKey, Named Pipes, Authenticode, Power, Registry, 16 embedded JS/CSS scripts)
│   └── brex_app/         # Win32 window manager (MainWindow, LittleWindow, FloatWindow, LauncherWindow) + Multi-WebView2 host + Shell Chrome UI
├── assets/icons/         # Search.ico & high-DPI PNGs
├── installer/            # Inno Setup script (BrexSearchSetup.iss)
└── docs/                 # Full REA, Architecture, QA & Release documentation
```

### Selected Crates (`x86_64-pc-windows-msvc`)
- **Win32 & COM:** `windows 0.62`, `windows-core 0.62`, `webview2-com 0.39.1`
- **Serialization & Text:** `serde 1.0`, `serde_json 1.0`, `regex 1.13`, `roxmltree 0.21`, `url 2.5`, `html-escape 0.3`, `base64 0.23`
- **Concurrency & Networking:** `tokio 1.54`, `reqwest 0.13` (`rustls` TLS — zero OpenSSL DLLs)
- **Persistence & Crypto:** `rusqlite 0.34` (`bundled` SQLite — zero external `sqlite3.dll`), `aes-gcm 0.10`, `sha2`, `hmac`, `pbkdf2`, `zip`
- **Utilities & Dialogs:** `chrono 0.4`, `uuid 1.29`, `winreg`, `rfd` (native Windows file/folder pickers), `notify` (filesystem watcher for Screenshots & Folder Sync)

---

## 3. Window & Multi-WebView2 Stage Architecture (`brex_app`)

To avoid Win32 HWND airspace clipping and achieve `searchbrowser.app` visual fidelity across both **Windows 10** and **Windows 11**:

1. **Custom Borderless Native Win32 Frame (`MainWindow`):**
   - Created with `WS_OVERLAPPEDWINDOW`, extended client area via `WM_NCCALCSIZE` (returning `0` on `wParam == TRUE` when non-iconic while preserving `WM_NCHITTEST` 6px resize borders, maximize bounds via `WM_GETMINMAXINFO`, Aero Snap, and `DWMWA_WINDOW_CORNER_PREFERENCE = DWMWCP_ROUND`).
   - Applies Windows 11 Mica/Acrylic (`DWMWA_SYSTEMBACKDROP_TYPE`) and Dark Mode (`DWMWA_USE_IMMERSIVE_DARK_MODE`) via `dwmapi.dll`.
2. **Chrome UI Layer (`chrome_wv`):**
   - Full-client child `ICoreWebView2Controller` rendering the Space OKLab gradient wash, collapsible Sidebar (`Left` / `Right` / `Icons` / auto-hide), Top Tab Strip, Pin Squares (3-column grid), Pin Folders & Live RSS, Tab Groups, Circular Space Switcher Dots, Segoe Fluent SVG action icons, Translucent Pill Address Capsule, Side Panel / AI Assistant Chat Panel, Bookmarks Bar, Split Dividers + Focus Ring (`#8FB5FF`), and `HomeNewTabView` / Internal Pages (`Settings`, `History`, `Downloads`, `Bookmarks`, `Archive`, `Importing`, `Passwords`, `Welcome`).
3. **Content Stage Panes (`pane_wvs[0..4]`):**
   - Independent hardware-accelerated child `ICoreWebView2Controller` HWNDs positioned strictly inside calculated Stage sub-rectangles (`Bounds`), separated by 8px split divider gutters drawn/dragged smoothly by `chrome_wv`.
   - Spaces with `shares_sign_ins = false` bind distinct `ICoreWebView2ControllerOptions` profile names; Private tabs enable `SetIsInPrivateModeEnabled(true)`.
   - When modals (`Omnibox`, `TabSwitcher`, `MainMenu`, `SiteCard`, `SpaceColorPicker`, `QuitDialog`) or **Peek** open over live web content, content pane HWNDs are cleanly hidden (displaying blurred cached tab preview thumbnails underneath the frosted modal in `chrome_wv`) and restored immediately on dismiss—completely eliminating airspace flicker and popup HWND z-order bugs.
4. **Companion Native Windows:**
   - **`LittleWindow`:** Compact borderless browser window (`WS_OVERLAPPEDWINDOW`) with "Open in Main Window" (`Ctrl+O`) promotion.
   - **`FloatingVideoWindow`:** Always-on-top borderless window (`WS_EX_TOPMOST`) for Picture-in-Picture / floating video isolation.
   - **`GlobalLauncherWindow`:** Topmost borderless floating Spotlight bar triggered system-wide by Win32 `RegisterHotKey`.

---

## 4. Data Storage, Security & OS Integration

- **Storage Root:** `%LocalAppData%\BrexSearch\`
  - `settings.json`, `shortcuts.json`, `keywords.json`, `search-sites.json`, `installed.json`, `contact-card.json`, `profiles.json`, `vault.dat`, `favicons.db`
  - `Profiles\<profile-uuid>\` (`session.json`, `spaces.json`, `bookmarks.json`, `history.json`, `archive.json`, `downloads.json`, `pin-folders.json`, `groups.json`, `splits.json`, `styles.json`, `hidden.json`, `permissions.json`)
  - All JSON writes go through `AtomicJsonStore` (`<path>.tmp` write + flush + atomic replace).
- **Cryptographic Vault:** `vault.dat` encrypted per-user with Win32 **DPAPI (`CryptProtectData`)** + application entropy (`OfficeCommun.BrexSearch.Vault.v1`). Chromium importer decrypts `v10`/`v11` AES-256-GCM passwords using DPAPI-unwrapped `Local State` master keys.
- **Coding Agent IPC:** Named Pipe `\\.\pipe\SearchAgent` verifying peer PID via `GetNamedPipeClientProcessId` → `QueryFullProcessImageNameW` → `WinVerifyTrust` Authenticode signature + user consent dialog + 90 calls/min rate limit + `PromptInjectionDetector`.
- **Single Instance & Protocol Associations:** Per-user Named Pipe `\\.\pipe\BrexSearch_SingleInstance_<SID>` forwarding external URLs/files; HKCU `Software\RegisteredApplications` & `StartMenuInternet\BrexSearch\Capabilities` registration for legitimate Windows Default Apps selection.
