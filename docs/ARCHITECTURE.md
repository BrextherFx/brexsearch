# BrexSearch 2.0 Architecture

BrexSearch 2.0 replaces the legacy Edge WebView2 host with a 13-crate Rust workspace paired with a Vite/React/TypeScript application shell running on Chromium Embedded Framework (`cef = "158.0.0"`).

## High-Level System Diagram

```text
+-------------------------------------------------------------------+
|  BrexSearch.exe (CEF sandbox bootstrap) -> loads BrexSearch.dll   |
|  Export: RunWinMain()                                             |
|                                                                   |
|  +---------------------------+      +--------------------------+  |
|  | Win32 / DWM Frame         |      | Tokio Async Runtime      |  |
|  | (brex_app::win32)         |      | - AI SSE Streaming       |  |
|  | - Borderless DWM glass    |      | - GitHub Release Updates |  |
|  | - Per-monitor V2 DPI      |      | - RSS Live Folders       |  |
|  | - 15ms CEF message pump   |      | - Translation Provider   |  |
|  +-------------+-------------+      | - Named Pipe Agent IPC   |  |
|                |                    +-------------+------------+  |
|  +-------------v----------------------------------v------------+  |
|  | AppState + CefBrowserBridge (crates/brex_app)               |  |
|  +-------------+----------------------------------+------------+  |
|                | Typed IPC (brex_ipc / brex_browser)              |
|  +-------------v-------------+      +-------------v------------+  |
|  | Shell Browser HWND        |      | Tab / Split Child HWNDs  |  |
|  | Origin: brex://app/       |      | Isolated RequestContexts |  |
|  | React 19 + TS + Zustand   |      | Untrusted Web Content    |  |
|  | window.brexChrome API     |      | window.brexPage API      |  |
|  +---------------------------+      +--------------------------+  |
+-------------------------------------------------------------------+
```

## Workspace Crate Layout

| Crate | Responsibility |
| --- | --- |
| `brex_app` | Win32 message loop (`RunWinMain`), `AppState`, `CefBrowserBridge`, embedded Vite UI serving (`OUT_DIR/frontend_assets.rs`). |
| `brex_chromium` | CEF initialization, custom `brex://app/` scheme handler, `BrexCefApp` V8 extensions, `BrexCefClient` handlers, `ChromiumHost` child HWND manager, CDP evaluation/screenshots. |
| `brex_browser` | Trait abstraction (`BrowserEngine`), channel handle (`ChannelEngineHandle`), and deterministic storage-key computation (`compute_storage_key`). |
| `brex_ipc` | Serializable commands/events (`EngineCommand`, `EngineEvent`, `RectBounds`, `PaneLayoutSpec`, `PageBridgeMessage`). |
| `brex_core` | Core domain models (`AppSettings`, `TabItem`, `Space`, `ProfileDataSnapshot`), OKLab math, Omnibox ranker, parsers (`CRX3`, RSS, HTML bookmarks, `mozlz4`), URL/Shield rules. |
| `brex_data` | `BrowserDatabase` (`brexsearch.db` WAL SQLite + migrations), `FaviconDbStore`, `VaultStore` (DPAPI encrypted JSON), `AtomicJsonStore`, `BrowserImportService`. |
| `brex_downloads` | Filename traversal/character sanitization (`sanitize_download_filename`), collision-free target resolution (`unique_destination_path`). |
| `brex_profiles` | Multi-profile coordination (`ProfileCoordinator`) and storage key binding across profiles/spaces/incognito. |
| `brex_security` | Unified security policy helpers (`SHELL_ORIGIN_CSP`, `resolve_site_permission`), Shield/Tracker/Injection utilities, Windows Hello & Authenticode re-exports. |
| `brex_extensions` | Chrome Web Store / unpacked MV3 extension loading & URL/private-mode permission filtering (`is_extension_active_for_url`). |
| `brex_services` | AI provider SSE streaming (`AiClient`), search auto-suggest, extension installer, RSS feeds, lifecycle sleep/archive policy, translation, folder sync. |
| `brex_sync` | Cross-device folder sync coordinator (`FolderSyncService`). |
| `brex_win` | Win32 helpers, DPAPI wrappers, Windows Hello verification, global hotkeys, Single Instance / Agent Named Pipes, screenshot watcher, injected page scripts. |

## Process & Threading Model

1. **Multi-Process Chromium Topology:** `BrexSearch.exe` (official CEF `bootstrap.exe`) dispatches secondary `--type=renderer`, `--type=gpu-process`, and `--type=utility` processes cleanly inside Chromium's sandbox via `brex_chromium::try_execute_subprocess(&mut cef_app, sb_opt)` without touching Win32 UI or SQLite stores.
2. **UI & Engine Integration:** The main browser process initializes a multi-threaded Tokio runtime, runs `initialize_browser_process` with `multi_threaded_message_loop: 0`, and integrates CEF work into the Win32 `HWND` event loop via `TIMER_CEF_PUMP` (15ms) plus on-demand `WM_APP_WAKE` callbacks from `on_schedule_message_pump_work`.
3. **Host-to-Shell & Shell-to-Host Synchronization:** React measures `#stage` and `[data-split-pane]` bounding rects via `ResizeObserver` and dispatches `set_layout_geometry` to Rust, which updates native Win32 child `HWND` bounds, visibility, z-order, and rounded clipping regions (`CreateRoundRectRgn`).
