# Unknown Behaviours, Limitations & Areas Requiring Dynamic Testing

In accordance with strict reverse-engineering discipline, this document lists **every aspect of `Search.app` that could NOT be conclusively verified** through static analysis on Windows, along with the exact source of uncertainty and how to resolve it.

---

## 1. Host & Tooling Limitations
1. **No macOS Execution Environment:** Because analysis ran on Windows x64 and `Search.app` is an ARM64 Mach-O (`minos 14.0`, `sdk 27.2`), the binary was **never executed**. Live layout geometry, frame timings (`PaceFrames`, `FoldFrames`), animations, Liquid Glass visual fidelity (`macOS 26+`), and WebKit runtime side effects remain unverified dynamically.
2. **Unsupported macOS-Only REA Tools:** On Windows, REA reports `unsupported_host` for:
   - `inspect_asset_catalog` (`assetutil`), `inspect_plist` (`plutil`), `inspect_macho`, `demangle_swift`, `inspect_signature`, `inspect_native_dispatch_metadata`, `capture_native_ui_scenario`, `observe_native_calls`.
   - `Assets.car` BOM `FACETKEYS` (`9` entries) and `CARHEADER` were parsed directly in Python, confirming only `AppIcon` and `AppIcon_Assets/*` exist inside it, while exact color RGBA values inside `Color-1`..`Color-5` rendition blocks were not decoded.
3. **No Deep Decompiler Provider Configured (Ghidra/Hopper/IDA/Kuna):** Control-flow pseudocode of individual Swift functions was not generated. However, Swift type/field metadata (`1,095` types), Objective-C metadata (`235` classes), `3,480` imported symbols, `4,007` C-strings, and `2,333` clean Swift inline small strings exposed almost the entire functional surface, internal module names, and embedded scripts.

---

## 2. Unverified Application Details & Schemas

### 2.1 Exact On-Disk Storage Directory & JSON Schemas
- **Unknown:** Exact directory name under `~/Library/Application Support/` (e.g., `Search` vs `com.officecommun.search`) and exact serialized JSON field types/defaults for `settings.json`, `session.json`, `spaces.json`, `pins.json`, `bookmarks.json`, `archive.json`, `downloads.json`, `hidden.json`, `styles.json`, `search-sites.json`, and `favicons.sqlite` table schema.
- **Why:** File I/O path construction uses Foundation `URL.appendingPathComponent` with short/dynamic strings and `Codable` synthesis; while most `CodingKeys` enums were recovered (`Space`, `PinDef`, `PinFolder`, `Bookmark`, `Archived`, `TabGroup`, `Session.Entry/Split/Shape`, `Profile`, `Keyword`, `Keep`, `SearchSite`, `Veil`, `SpacesExport`), exact default values and SQLite `CREATE TABLE` DDL for `favicons.sqlite` were not in `__cstring`.
- **Resolution:** Dynamic inspection of `~/Library/Application Support/<AppDir>/` after launching `Search.app` on macOS, or targeted Ghidra/disassembly of `Store` / `Favicons` initializers.

### 2.2 Exact Default Menu Shortcuts (`Shortcuts.swift`)
- **Unknown:** Complete list of default `KeyCombo` mappings for every `Search.Command` beyond those explicitly mentioned in UI strings and release notes (e.g., `Cmd+T`, `Cmd+W`, `Shift+Cmd+W`, `Cmd+L`, `Cmd+K`, `Cmd+S`, `Cmd+F`, `Cmd+R`, `Cmd+Z`, `Shift+Cmd+T`, `Shift+Cmd+B`, `Shift+Cmd+D`, `Opt+Shift+Cmd+D`, `Shift+Cmd+P`, `Shift+Cmd+R`, `Shift+Cmd+J`, `Cmd+Y`, `Opt+Cmd+N`, `Opt+Cmd+I`, `Opt+Cmd+J`, `Opt+Cmd+C`, `Ctrl+Tab`, `Ctrl+1..9`, `Cmd+1..9`, `Cmd+O`, `Shift+Cmd+Space`, `Ctrl+Opt+Cmd+.`).
- **Resolution:** Inspect `Settings > Keyboard & Mouse > Shortcuts` on a running macOS instance or disassemble `Shortcuts.swift` constructor tables.

### 2.3 Companion & Downloadable Binaries Not Included in `Search.dmg`
1. **`search-ai-engine`:** Downloaded dynamically when user enables local AI (`This Mac`). Its binary format, exact CLI flags/JSON protocol over stdin/stdout pipes, and download endpoint (presumably fetched from `appcast.json` or embedded URL) are **unknown** because only its bundle ID (`com.officecommun.search.ai-engine`), sandbox flag, and GGUF URL (`Qwen3-1.7B-Q4_K_M.gguf`) are inside `Search`.
2. **`search-mcp`:** Mentioned in UI string `claude mcp add search -- /path/to/Search/search-mcp`; not present inside `Search.app` bundle (likely distributed alongside or separately, or handled by `agent.sock` bridge).
3. **`Developer Tools Lite` & `Developer Tools Full` packages:** Downloaded on demand, signature-checked against Office Commun's key, and loaded via `SearchPluginAPI`. Their internal bundle contents and JS/CSS payloads are **not in `Search.dmg`**.
4. **`https://officecommun.com/search/appcast.json` live payload:** Network calls were deliberately not made during static reconnaissance; live schema/fields beyond `Updater.Release` (`version`, `build`, `archive`, `dmg`, `sha256`, `dmgSha256`, `notes`, `minimumSystemVersion`) and `DevToolsOffer` / `AIEngine.Offer` remain unverified at runtime.

### 2.4 Wire Protocols Requiring Dynamic Capture / Disassembly
1. **`agent.sock` JSON-RPC Schema:** Observed verbs include `list_tabs`, `open_tab`, `read_page`, `wait_for`, click/focus/set/submit/scroll/key press, and error codes (`stale_element`, `bad_handle`, `bad_key`, `bad_text`, `not_allowed`, `refused_address`, `hello_first`, `too_much`, `no_window`), plus `PageHands.swift` JS signatures. Exact JSON request/response field names for every verb (e.g., `click`, `type`, `press`, `scroll`, `close_tab`, `screenshot`) require either running `search-mcp` / inspecting `AgentSession` disassembly.
2. **`bench.sock` Protocol:** ~60+ test command names observed in `cstrings`, relevant only for automated testing (`--test`).
3. **`ICloudSync` CloudKit Record Schema & Encryption Format:** `ICloudSync`, `CloudKitEngine`, and `ICloudMerge` use `CKRecord`/`CKRecordZone` with E2E encryption (`CryptoKit`), plus `ICloudLedger`. Exact record type names, key derivation, and conflict-resolution merge rules are **unknown** without disassembly or macOS runtime logs.
4. **Apple Passwords Helper Framing (`ApplePasswords.swift`):** Uses SRP-6a (`SRPClient`, RFC 5054 2048-bit prime) and commands (`CmdGetLoginNames4URL`, `CmdGetPassword4LoginName`, `CmdGetOneTimeCodes`, `CmdDidFillOneTimeCode`) to talk to macOS `PasswordManagerBrowserExtensionHelper.app`. (Since this helper does not exist on Windows, exact wire framing is unnecessary for a Windows port unless targeting cross-platform Apple Passwords via an external extension.)
5. **Procedural New Tab Wallpapers & Stickers (`HomeRender`):** Exact vector/drawing algorithms for the 10 scenic walls (`openRoad`..`monsoonForest`) and 10 `StickerPack` themes live in Swift code (`Scene`, `Pen`, `Seeded`) and require dynamic screenshots or code disassembly to match visually.

### 2.5 Exact Default Preference Values (`Preferences`)
- `Prefs.swift` defines 190 observable preference properties. Many defaults are stated explicitly in `WhatsNew` & Settings descriptions (e.g., on a fresh install: tabs down the side, links from other apps in small window, `iCloud Sync` and `Handoff` on after welcome, `Meet PiP` on, `Pin previews` on, `Tab icons` default over letters, `Show how far you've read` off, `Screenshots in Downloads` off, `Developer Mode` local sites off, `Agents` off, `Bench` off, `AI` off, `Spaces` off until enabled or `Set Up Like Arc`, `Update ready` pill on). Exact defaults for every remaining boolean/enum should be verified via `defaults read com.officecommun.search` or clean first launch on macOS.

---

## 3. Recommended Verification Before/During Phase 3–4 (Optional)
If a macOS environment or live screenshots become available:
1. Capture screenshots of: Welcome flow, Left Sidebar (with Spaces, Pin Squares, Pin Rows, Live Folder, Tab Group, Split View), Top Tab Strip, Floating Omnibox, Site Card, Settings (all 12 pages), Downloads Float, AI Panel, and `HomeTheme` wallpapers.
2. Dump `~/Library/Application Support/` and `~/Library/Preferences/com.officecommun.search.plist` from a fresh test profile to lock down 100% of default JSON schemas and shortcut bindings.
3. Inspect live `https://officecommun.com/search/appcast.json` (if authorized) or test `agent.sock` protocol handshake.
