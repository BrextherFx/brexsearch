# Chromium Embedded Framework (CEF) Integration

BrexSearch 2.0 embeds **CEF `158.0.6+g23f1736+chromium-158.0.8127.89`** via the Rust `cef = "158.0.0"` crate (`sandbox` + `resources` features) with zero runtime dependence on WebView2 or installed Edge components.

## Runtime Binary Architecture & Sandbox

CEF 158 on Windows separates the Chromium sandbox executable from application code via `bootstrap.exe` + dynamic library entry loading:

- **`BrexSearch.exe`**: Copied from `third_party/cef/bootstrap.exe` by `crates/brex_app/build.rs`. Initializes Chromium's early `chrome_elf.dll` / sandbox broker hooks and resolves the peer DLL matching its basename (`BrexSearch.dll`).
- **`BrexSearch.dll`**: Built by `crates/brex_app` (`crate-type = ["cdylib", "rlib"]`) exporting `#[no_mangle] pub extern "system" fn RunWinMain(...)` with embedded Win32 icon and `VERSIONINFO` resources.
- **Boot Flow:** `RunWinMain` builds `BrexCefApp` and invokes `try_execute_subprocess(&mut cef_app, Some(sandbox_info))`. Secondary renderer/GPU/network processes run sandboxed and exit immediately; the main browser process starts Tokio, opens SQLite state, and calls `initialize_browser_process`.

## Profile & Space Storage Isolation (`ChromiumHost`)

`crates/brex_chromium/src/host.rs` creates per-context `CefRequestContext` directories directly underneath canonicalized `%LOCALAPPDATA%\BrexSearch\CefData`:

- **Key Calculation (`brex_browser::compute_storage_key`):**
  - Private/Incognito tabs: `private_<profile_id>` with empty `cache_path` (in-memory ephemeral `RequestContext`, never written to disk).
  - Shared-cookie Spaces (`shares_sign_ins = true`): `profile_<profile_id>`.
  - Isolated Spaces (`shares_sign_ins = false`): `profile_<profile_id>_space_<space_id>`.
- Passing direct single-level child directories (`CefData\<key>`) without Windows `\\?\` UNC prefixes satisfies Chromium 158's `ProfileManager::CreateProfileAsync` validation.

## Custom `brex://app/` Scheme & Origin Isolation

`BrexCefApp::on_register_custom_schemes` registers `brex` with `STANDARD | LOCAL | SECURE | CORS_ENABLED | FETCH_ENABLED`.

- **`MemoryResourceHandler` (`crates/brex_chromium/src/scheme.rs`):** Serves embedded Vite bundle files (`index.html`, `assets/app.js`, `assets/index.css`), app icons (`/icon.png`), and cached SQLite favicons (`/favicon?host=...`) or SVG monograms.
- **Response Headers:** Applies `Cache-Control: no-cache`, `Access-Control-Allow-Origin: brex://app`, and strict Content Security Policy restricting scripts and connections to `'self' brex:`.

## Browser Capabilities & CDP

`BrexCefClient` (`crates/brex_chromium/src/client.rs`) and `ChromiumHost` implement:

- **Navigation & Lifecycle:** Back/Forward/Reload (`reload_ignore_cache`)/Stop, popup interception (`on_before_popup` -> opens tab or Peek modal), child `HWND` rounded card masking (`SetWindowRgn`), and tab suspension.
- **Request Interception:** Enforces BrexSearch Shield domain blocking, strips click-tracking query parameters (`ClickTrackerStripper`), performs HTTPS-First upgrades (`UrlClassifier::try_upgrade_https`), and injects `Sec-GPC: 1`.
- **Downloads:** Routes `on_before_download` through `brex_downloads::unique_destination_path` respecting `ask_where_to_save`, streaming live byte progress (`EngineEvent::DownloadUpdated`).
- **Chrome DevTools Protocol (`BrexDevToolsObserver`):** Sends `Runtime.evaluate` (returning JSON page text snapshots, translation excerpts, and Agent DOM actions) and `Page.captureScreenshot` (live preview backdrop & `Pictures\BrexSearch\Capture_*.jpg` saves). Also attaches native Chromium DevTools (`h.show_dev_tools`) on `F12`.

## Clean Shutdown Guarantees

During window destruction in `crates/brex_app/src/lib.rs`, `ChromiumHost::close_all()` closes all child browsers, pumps `cef::do_message_loop_work()` until `browser_map` drains, drops `CefBrowserBridge` / `BrexCefApp`, and calls `cef::shutdown()`. This prevents dangling CEF observer assertions on exit.
