# BrexSearch 2.0 — Architecture & Codebase Audit (Phase 1)

**Date:** 2026-12-03  
**Baseline Version:** `1.0.36` (local git branch `main` at `BrexSearch`)  
**Target Architecture:** BrexSearch 2.0 — Native Rust + Win32 + Chromium Embedded Framework (CEF) + React / TypeScript / Vite Shell  

---

## 1. Executive Summary

The existing **BrexSearch** repository is a mature, modular Windows x64 Rust application organized as a 5-crate Cargo workspace (`brex_core`, `brex_data`, `brex_services`, `brex_win`, `brex_app`). Most domain models, security engines, parsers, native Windows integrations, and network services are already cleanly separated from the rendering layer and require zero WebView2 dependencies.

However, **all browser rendering, Chrome UI hosting, state mutation, and IPC orchestration** currently converge inside `crates/brex_app`:
- **`crates/brex_app/src/webview/mod.rs` (2,545 lines):** Directly embeds Microsoft Edge WebView2 (`webview2-com = "0.39.1"`) for both the browser shell (`https://brex.internal/index.html`) and every tab, peek view, side panel, popup, and global launcher.
- **`crates/brex_app/src/bridge/mod.rs` (5,130 lines):** Monolithic hub holding `AppState`, `BrowserState`, `HostCommand`, IPC message dispatch, Omnibox resolution, Deck generation, AI turn orchestration, and WebView2 script injection triggers.
- **`crates/brex_app/src/ui/` (`app.js`: 4,306 lines, `style.css`: 3,329 lines, `shell.html`: 83 lines):** Vanilla JavaScript/CSS SPA tightly coupled to `window.chrome.webview.postMessage` and `https://brex.internal/*`.
- **`crates/brex_data`:** Uses `AtomicJsonStore` JSON snapshots for most browser state alongside DPAPI `VaultStore` and SQLite (`rusqlite`) only for `FaviconDbStore`.

This audit establishes the exact inventory of existing capabilities to preserve, every WebView2 coupling point to remove, the local toolchain verification results, and the phased blueprint for migrating to **CEF + React/TypeScript + SQLite** without rewriting proven domain logic.

---

## 2. Repository Inventory & Crate-by-Crate Audit

### 2.1 Workspace Crates (`Cargo.toml` — Version `1.0.36`)

| Crate | Purpose & Modules | Approx. Lines | Dependencies Relevant to Migration | Reuse Verdict |
|---|---|---:|---|---|
| **`brex_core`** | Pure domain models (`models`, `models/settings`), OKLab Space wash & contrast math (`color`), Command Palette registry (`commands`), Netscape bookmarks / CSV passwords / `.jsonlz4` / CRX3 / RSS / Markdown parsers (`parsing`), Omnibox ranker (`search`), Shield ad/tracker blocker, URL classifier, click-tracker stripper, prompt-injection detector, `SecretProtector` trait (`security`) | ~3,670 | Zero UI or WebView2 dependencies (`serde`, `url`, `uuid`, `chrono`, `regex`, `roxmltree`, `zip`, `html-escape`) | **Preserve 100%** (extend cleanly with new models as needed) |
| **`brex_data`** | Profile directory manager (`stores/profile_manager`), `AtomicJsonStore` (`stores/atomic`), DPAPI encrypted `VaultStore` (`stores/vault`), SQLite `FaviconDbStore` (`sqlite`), multi-browser importer (`importers`: Chrome, Edge, Brave, Vivaldi, Opera, Arc, Firefox, Zen, HTML, CSV, MozLz4) | ~1,305 | `rusqlite` (bundled), `serde_json`, `brex_core`, `brex_win` (`ChromiumDpapiUnprotector` referenced cleanly via trait) | **Preserve & Expand**: retain importers, `VaultStore`, and `FaviconDbStore`; rename `get_webview_user_data_folder` -> profile engine data helper; add **versioned SQLite schema, migrations, transactions, and backup/restore** |
| **`brex_services`** | AI SSE/JSON client (`ai`: Anthropic, OpenAI, Gemini, OpenRouter, Ollama, LM Studio, Local), CRX3/unpacked extension manifest loader (`extensions`), RSS/Atom feed poller (`feeds`), tab sleep policy & GitHub updater with SHA-256 verification (`lifecycle`), OpenSearch query suggester (`suggestions`), local folder sync (`sync`) | ~1,660 | `reqwest`, `tokio`, `sha2`, `brex_core`, `brex_data`; zero WebView2 deps | **Preserve & Split/Wire**: split cleanly where workspace structure calls for `brex_extensions` and `brex_sync`, or re-export cleanly while migrating state storage to SQLite |
| **`brex_win`** | Win32 DPAPI (`dpapi`), Windows Hello `UserConsentVerifier` (`hello`), Global HotKeys (`hotkeys`), Single-Instance & Authenticode-verified Coding Agent named pipes (`ipc`), WinVerifyTrust Authenticode checker (`security`), Protocol registration & native messaging host discovery (`system`), Power/Battery & Screenshot watchers (`watchers`), 16 embedded JS helper scripts (`scripts/`) | ~1,520 + 16 scripts | `windows = "0.62"`, `winreg`, `notify`, `tokio`; Note: injected scripts use `window.chrome.webview?.postMessage(...)` | **Preserve Rust modules 100%**; replace `window.chrome.webview.postMessage` in `crates/brex_win/scripts/*` with a **CEF native bridge (`window.brexBridge` / CEF `CefMessageRouter` or custom V8 binding)** |
| **`brex_app`** | Binary `BrexSearch.exe`: Win32 borderless frame / DWM Mica & Acrylic (`win32`), Chromium WebView2 host (`webview`), state & command hub (`bridge`), embedded vanilla HTML/CSS/JS chrome (`ui`), `main.rs`, `build.rs` (`rc.exe` + `app.manifest` PerMonitorV2) | ~16,200 | `webview2-com = "0.39.1"`, `windows`, `rfd`, `tokio` | **Refactor Heavily**: extract engine to `brex_chromium` + `brex_browser`, IPC schemas to `brex_ipc`, security/downloads/profiles/extensions/sync orchestration into dedicated crates, keep `brex_app` as thin Win32 + CEF app runner |

---

## 3. Existing Functionality Requiring Full Preservation

All existing `v1.0.36` capabilities must carry forward into BrexSearch 2.0 with real backing functionality:
1. **Window & Visual Experience (`crates/brex_app/src/win32/mod.rs`):**
   - Borderless Win11/Win10 window (`WS_OVERLAPPEDWINDOW | WS_CLIPCHILDREN`) with `WM_NCCALCSIZE` work-area maximizing, `WM_NCHITTEST` custom resize borders down to `280×200`, `WM_DPICHANGED` PerMonitorV2 scaling, fullscreen (`F11`) state save/restore, `DwmSetWindowAttribute` dark title mode, rounded corners (`DWMWCP_ROUND`), `Mica` / `Acrylic` backdrop (`DWMWA_SYSTEMBACKDROP_TYPE`), and rounded card corner clipping (`CreateRoundRectRgn`).
2. **Spaces, Profiles & Isolation:**
   - Multiple Profiles and per-Space appearance (`OkLabColor` wash + `0–11` rotary contrast knob, 8 official swatch pairs), Space icons/letters, `shares_sign_ins` storage boundaries (isolated vs. shared profile storage contexts), Link Routing rules (air-traffic control), and Demo Sidebar loader.
3. **Tabs, Splits, Peek & Organization:**
   -Pinned `3×2` favorite icon tiles, wide pinned rows, collapsible pin folders, Live RSS/Atom folders, arbitrarily nested Tab Groups with topic auto-grouping, up to 4-pane Split Views + saved Split Presets, Link Peek modal/overlay, archive & recently closed tab stack, idle tab sleep/discard with battery awareness (`PowerSessionMonitor`).
4. **Navigation, Omnibox & Global Launcher:**
   - Omnibox unified ranking (`OmniboxRanker`: `/commands`, Open Tabs, Pinned Tabs, Bookmarks, History, Site Search aliases like `yt`, `gh`, `mdn`, OpenSearch suggestions, URL normalization), Global Launcher hotkey window.
5. **Security, Privacy & Native Windows Features:**
   - Shield ad/tracker blocker + YouTube telemetry helper, click-tracker parameter stripping (`ClickTrackerStripper`), `Sec-GPC: 1` header injection, HTTPS-First upgrades, interactive Site Veil element hiding + per-site custom CSS (`SiteStyle`) + Dusk page darkening, DPAPI `VaultStore` gated by Windows Hello, Authenticode-verified named-pipe bridge (`\\.\pipe\BrexSearch_SingleInstance_*` & Coding Agent pipe), single-instance CLI forwarding.
6. **Productivity & Tools:**
   - Better Meetings countdown & split launch, Decks Studio presentation builder + Markdown export, AI Assistant (`Anthropic`, `OpenAI`, `Gemini`, `OpenRouter`, `Ollama`, `LM Studio`, `Local` + prompt-injection scanner), Reading Mode, Video Float / PiP & media playback controls, Page Capture / PDF export, multi-browser Importer (Chrome/Edge/Brave/Vivaldi/Opera/Arc/Firefox/Zen), Local Folder Sync, GitHub Releases Updater + SHA-256 verification.

---

## 4. Complete Inventory of WebView2 & Legacy UI Coupling Points

All Microsoft Edge WebView2 dependencies and communication shims are localized to these exact areas:

1. **Cargo Dependencies:**
   - `Cargo.toml` & `crates/brex_app/Cargo.toml`: `webview2-com = "0.39.1"`.
2. **Browser Host Implementation (`crates/brex_app/src/webview/mod.rs`):**
   - `CreateCoreWebView2EnvironmentWithOptions`, `ICoreWebView2Environment`, `ICoreWebView2Environment10` (profile isolation + `SetIsInPrivateModeEnabled`).
   - `ICoreWebView2Controller` / `ICoreWebView2Controller2` (`SetBounds`, `SetIsVisible`, `SetDefaultBackgroundColor`, `MoveFocus`, `AcceleratorKeyPressed`).
   - `ICoreWebView2` / `_3` / `_4` / `_7` / `_8` / `_15` / `_16` / `_19` (navigation, `ExecuteScript`, `AddScriptToExecuteOnDocumentCreated`, `WebResourceRequested` for `https://brex.internal/*` + Shield blocking + `Sec-GPC`, `WebMessageReceived`, `NewWindowRequested`, `PermissionRequested`, `DownloadStarting`, `FaviconChanged`/`GetFavicon`, `IsDocumentPlayingAudioChanged`/`SetIsMuted`, `PrintToPdf`, `CapturePreview`, `SetMemoryUsageTargetLevel`, `TrySuspend`).
   - Direct `show_webview2_missing_dialog` fallback (`MessageBoxW`).
3. **IPC & Script Bridge (`crates/brex_app/src/bridge/mod.rs` & `crates/brex_app/src/ui/app.js`):**
   - Chrome UI sends actions via `window.chrome.webview.postMessage(...)` and receives host snapshots via `PostWebMessageAsJson`.
   - Page helper scripts in `crates/brex_win/scripts/*.js` send isolated page events (`hover_link`, `peek_link`, `split_link`, `nav_back`, `veil_pick`, form fill events) via `window.chrome.webview.postMessage(...)` routed to `handle_page_webview_message`.
   - Internal shell & favicons load via virtual HTTPS URL `https://brex.internal/*` intercepted in `WebResourceRequested`.
4. **Data Path Naming (`crates/brex_data/src/stores/profile_manager.rs`):**
   - `get_webview_user_data_folder()` constructs `<profile_dir>/WebView2/(Shared | Space_<id>)`. Under CEF, per-profile/per-space/private storage maps cleanly to `CefRequestContext` cache paths (`CefData/...`).

---

## 5. Toolchain Verification (Local Environment)

Inspected directly on this Windows 11 x64 host:
- **Rust / Cargo:** `rustc 1.100.0` (`x86_64-pc-windows-msvc`), `cargo 1.100.0` — current `cargo test --workspace --no-run` compiles cleanly in ~7s.
- **Microsoft C++ Build Tools:** Visual Studio Build Tools 18 (`C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools`), **MSVC toolset `14.51.36231`**.
- **Windows SDK:** `10.0.26100.0` (includes `rc.exe` and `signtool.exe`).
- **Node.js / npm:** `node v24.19.0`, `npm 11.17.0` (ready for React 18/19 + TypeScript + Vite build).
- **CMake / Ninja / Python:** `cmake 3.27.1`, `ninja.exe`, `Python 3.14.7`.
- **Inno Setup 6:** `ISCC.exe` verified present at `%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe`.
- **Disk Space:** `227.78 GB` free on `C:\`.
- **LLVM `libclang.dll`:** Not preinstalled globally on PATH (`LIBCLANG` empty).
  - **Key Finding:** `cef` / `cef-dll-sys` `158.0.0+158.0.6` (`tauri-apps/cef-rs`) uses **pre-generated Rust FFI bindings** and depends only on `cc`, `cmake`, `download-cef`, `serde_json`, `anyhow` — **no `libclang` or `bindgen` runtime is needed**. Additionally, **CMake `3.27.1` pre-dates VS 18 (2026)** as a named VS generator, so any CMake-based C++ builds (`libcef_dll_wrapper`) will explicitly use Ninja + MSVC (`vcvarsall.bat` / `CMAKE_GENERATOR=Ninja`) or VS `NMake Makefiles` cleanly rather than relying on CMake auto-detecting VS 18.
- **Spotify CEF Binary CDN:** Confirmed reachable (`cef_binary_158.0.7+g8900448+chromium-158.0.8127.108_windows64_minimal.tar.bz2`, ~172.8 MB).

---

## 6. Target BrexSearch 2.0 Architecture & Integration Strategy

### 6.1 Crate Layout (`crates/*`)

Adapt existing crates cleanly into the target modular architecture without discarding working implementations:
- `crates/brex_core`: Domain entities, color engine, command palette, Omnibox ranker, parsers, Shield rule tables (existing).
- `crates/brex_ipc`: Strongly typed **Rust ↔ React** and **Rust ↔ CEF ↔ Page** command/event contracts (`ClientCommand`, `HostEvent`, `StateSnapshotDto`, `PageEventDto`), replacing untyped `serde_json::Value` switches in `bridge/mod.rs`.
- `crates/brex_chromium`: Encapsulated Chromium/CEF engine crate:
  - CEF initialization (`CefExecuteProcess` multi-process entry, `CefInitialize` with bundled `libcef.dll`, `icudtl.dat`, `.pak`/locales, GPU hardware acceleration, and Chromium sandbox preserved).
  - `CefApp` + `CefRenderProcessHandler` (exposes safe `window.brexChrome.postMessage` only inside `brex://` shell origin, and isolated `window.brexPage.postMessage` inside web tabs).
  - `CefSchemeHandlerFactory` serving `brex://app/` (compiled Vite React bundle + icons + cached `/favicon?host=...`) with strict Content Security Policy.
  - `CefRequestContext` creation for Profile isolation, non-shared Space isolation, and Private (`incognito`) ephemeral storage.
  - Windowed child `CefBrowserHost` views parented cleanly into Win32 `HWND`s (`chrome`, `tabs`, `peek`, `side_panel`, `popup`, `launcher`) + `CefClient` handlers (`LifeSpanHandler`, `DisplayHandler`, `LoadHandler`, `RequestHandler`/`ResourceRequestHandler` for Shield + GPC + HTTPS-First, `DownloadHandler`, `ContextMenuHandler`, `FindHandler`, `KeyboardHandler`, `AudioHandler`, `PermissionHandler`, `DevTools` attachment).
- `crates/brex_browser`: Engine-agnostic browser controller managing tab lifecycle, split panes, peek layout geometry (`RectSpec`), navigation/history recording, active tab focus, sleep/discard timers, and capture/PDF/print requests cleanly separated from `AppState`.
- `crates/brex_data`: Retain `AtomicJsonStore` ONLY for one-time migration import; replace runtime state persistence with **`brexSearch.db` (SQLite + WAL mode + versioned schema migrations)** for Profiles, Spaces, Tabs, Tab groups, Splits, Pin folders, Bookmarks, History, Downloads, Archive/Closed tabs, Website styles/veil rules, Permissions, Search engines, Settings, Extensions metadata, and Sync metadata, plus JSON/SQLite backup & restore.
- `crates/brex_security`: Encapsulate DPAPI vault (`VaultStore` migration / SQLite credential store), Windows Hello gating, WebAuthn/Passkey management metadata, CSP policies, HTTPS-First enforcement, Shield tracker blocker, and coding-agent Authenticode consent gating.
- `crates/brex_profiles`: Profile & Space CRUD, Link Routing rules (`air traffic control`), OKLab palette & swatch assignment, storage-context key mapping.
- `crates/brex_downloads`: Download queue state machine bridging CEF `CefDownloadHandler` progress/pause/cancel/resume events into persistent SQLite history and OS Explorer reveal/open.
- `crates/brex_extensions`: Manifest v2/v3 parser, unpacked & CRX3 installer, permissions tracking, plus **documented CEF extension runtime integration & compatibility surface** (content scripts / declarative rules / popup UI vs. Chrome Web Store APIs where CEF embeds a Chrome runtime or stripped Alloy/Views limits apply).
- `crates/brex_sync`: Local folder sync service & conflict-safe timestamp merge backed by SQLite state + sync metadata.
- `crates/brex_services`: AI streaming/offline analyzer, RSS live folders, OpenSearch suggester, GitHub release updater.
- `crates/brex_win`: Win32 DWM/Mica/Acrylic windowing, PerMonitorV2 DPI, `WM_NCCALCSIZE`/`WM_NCHITTEST` sizing, DPAPI, Windows Hello, Global HotKeys, Authenticode verifier, named pipes, content scripts updated for CEF IPC.
- `crates/brex_app`: Thin binary entry point (`BrexSearch.exe`) handling `CefExecuteProcess` early subprocess exit vs. single-instance main browser bootstrap and message loop (`cef_do_message_loop_work` / Win32 STA pump integration).

### 6.2 CEF Subprocess & Multi-Process Architecture

Chromium/CEF requires spawning `--type=renderer`, `--type=gpu-process`, `--type=utility`, `--type=network` subprocesses with **sandbox support enabled**:
- **Self-Subprocess + Dedicated Helper Support:** At the very first line of `crates/brex_app/src/main.rs` (BEFORE `SingleInstancePipe`, logging hooks, or Tokio init), inspect CEF `CefExecuteProcess`: any Chromium child process (`--type=...`) immediately enters CEF's sandboxed child process loop and exits cleanly with CEF's exit code — never hitting single-instance forwarding or initializing the UI.
- Optionally build a lightweight `BrexSearchHelper.exe` or self-host via `CefSettings.browser_subprocess_path`, keeping distribution clean inside the application directory alongside `libcef.dll`, `chrome_elf.dll`, `icudtl.dat`, `v8_context_snapshot.bin`, `*.pak`, and `locales/`.

### 6.3 Frontend (`frontend/`) Architecture

Replace `crates/brex_app/src/ui/{shell.html, app.js, style.css}` with a structured **React + TypeScript + Vite** project under `BrexSearch/frontend/`:
- **State:** `zustand` store synchronized incrementally/cleanly with Rust over typed `brex_ipc` messages (`window.brexChrome.send(...)` -> `cef_v8_value` / `CefProcessMessage` -> Rust).
- **UI Primitives & Icons:** `lucide-react` icons, modular CSS tokens + CSS Modules / theme layers preserving DWM Mica/Acrylic transparency, Space OKLab washes, rotary dial controller, split resize dividers, Omnibox command/search modal, Setup onboarding wizard, Passwords/Downloads/History/Bookmarks/Extensions/AI/Decks/Settings panels.
- **Asset Delivery:** Vite builds static assets into `frontend/dist/`, embedded into `crates/brex_chromium` (or read cleanly in dev via Vite HMR server on `BREX_DEV_FRONTEND_URL` for rapid iteration, and bundled via `include_dir` / generated asset table into `brex://app/` for standalone builds).

### 6.4 Security Boundaries: Browser Shell vs. Untrusted Web Content

- **Origin Isolation:** Shell UI runs on `brex://app/` (or `https://app.brex.internal/` via `CefSchemeHandlerFactory`). Only this scheme receives the privileged `window.brexChrome` IPC bridge (`CefRenderProcessHandler::OnContextCreated` checks exact frame origin).
- **Content Scripts Isolation:** Arbitrary HTTP/HTTPS tabs only receive `window.brexPage`, which strictly accepts validated non-privileged UI helpers (`hover_link`, `peek_link`, `split_link`, `nav_back`, `veil_pick`), mirroring and tightening existing `handle_page_webview_message` isolation.
- **CSP & Navigation Guards:** Shell enforces strict `default-src 'self' brex:; img-src 'self' brex: data: blob:; style-src 'self' 'unsafe-inline' brex:;`. Untrusted web pages cannot navigate top-level shell frame to `brex://app/` internal UI unless explicitly routed by Rust tab controller.

---

## 7. Phased Migration Plan (Phases 2–8)

1. **Phase 2 — Chromium/CEF Engine (`brex_chromium`, `brex_browser`, `brex_ipc`):**  
   Fetch/pin official CEF `158.x` Windows x64 runtime locally (`third_party/cef` + `CEF_PATH` / Cargo cache), verify MSVC/Ninja build of CEF bindings (`cef` / `cef-dll-sys` or C ABI wrapper), implement CEF multi-process init + Win32 child embedding (`chrome` + multi-pane web tabs), custom `brex://app/` scheme, navigation controls, GPU acceleration, sandbox verification, and run a standalone Win32+CEF smoke binary verifying live web pages (`github.com`, `google.com`, video playback) before advancing.
2. **Phase 3 — React + TypeScript Shell UI (`frontend/`):**  
   Scaffold Vite + React + TypeScript + Zustand + Lucide icons, wire typed `brex_ipc` protocol between React ↔ CEF V8/scheme ↔ Rust, remove legacy `app.js`/`shell.html`/`style.css` & `webview2-com` completely, and verify shell rendering inside CEF.
3. **Phase 4 — Core Browser Fundamentals:**  
   Full multi-tab switching, back/forward/reload/stop/zoom/fullscreen, Profiles & Private incognito `CefRequestContext` isolation, History, Bookmarks, Downloads (`brex_downloads`), Omnibox & `/commands`, session restore, startup URL/crash recovery.
4. **Phase 5 — Advanced Workspace & Arc-Inspired Features:**  
   Spaces & OKLab rotary wash, Link Rules, Tab Groups, Pinned grid + Wide rows + Pin Folders + Live RSS folders, 2–4 pane Split Views with interactive dividers & presets, Link Peek card, Site Veil + Custom CSS + Dusk darkening, Tab Sleep & Memory trimming.
5. **Phase 6 — Security, Privacy & SQLite Schema (`brex_data`, `brex_security`):**  
   SQLite versioned migrations + automatic import/upgrade from legacy v1.0.36 JSON snapshots + transactional CRUD + backup/restore, DPAPI vault + Windows Hello unlock, Passkeys/WebAuthn policy, Permissions panel, Shield tracker blocking (`CefResourceRequestHandler::OnBeforeResourceLoad`), `Sec-GPC: 1`, HTTPS-First upgrades, Content-Security-Policy hardening, strict sandbox checks.
6. **Phase 7 — Advanced Ecosystem Features:**  
   Extension management (`brex_extensions` + CEF extension/content-script execution + documented CEF manifest support/limits), modular Translation service, Reader mode + PDF export + Page Screenshot capture (`CefBrowserHost` / canvas capture), DevTools window docking/inspection, AI Assistant panel + coding-agent pipe, Folder Sync, Multi-browser Importer.
7. **Phase 8 — Polish, Performance, Installer & Complete Documentation:**  
   DWM Mica/Acrylic polish, reduced-motion / Ryzen 5600H & GTX 1650 performance profiling & GPU compositing checks, self-contained CEF runtime bundler (`scripts/build-release.ps1` + updated `installer/BrexSearchSetup.iss` bundling `libcef.dll`, resources, locales, sandbox/helper), full test suite + benchmarks, and complete `docs/*.md` documentation (`ARCHITECTURE.md`, `CHROMIUM_INTEGRATION.md`, `FRONTEND.md`, `BACKEND.md`, `SECURITY.md`, `DATABASE.md`, `BUILD.md`, `TESTING.md`, `FEATURES.md`, `ROADMAP.md`).

> **Repository Policy:** All work in Phases 1–8 remains strictly local under `BrexSearch/`. No commits, tags, pushes, or GitHub releases are performed against the remote repository.
