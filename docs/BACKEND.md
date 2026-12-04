# Rust & Win32 Backend Architecture

The BrexSearch backend coordinates Win32 windowing, multi-process Chromium lifecycle, asynchronous network/AI/feed/update tasks, and encrypted/relational persistence.

## Entry Point & Message Loop (`crates/brex_app/src/lib.rs`)

- **Process Dispatch:** `RunWinMain` checks `try_execute_subprocess` for secondary CEF processes before initializing COM (`COINIT_APARTMENTTHREADED`), Per-Monitor V2 DPI scaling, crash panic logging (`%LOCALAPPDATA%\BrexSearch\crash.log`), and single-instance pipe forwarding (`SingleInstancePipe::try_forward_to_existing`).
- **Async Runtime:** A multi-threaded `tokio` runtime handles non-blocking release update checks (`UpdateChecker` on startup + 4h intervals), AI Server-Sent Events streaming, Live RSS folder refreshes, translation HTTP requests, and `AgentPipeServer` named-pipe automation requests.
- **Win32 Loop + CEF Work Pump:** `crates/brex_app/src/win32/mod.rs` drives a standard Win32 message loop (`GetMessageW` -> `DispatchMessageW`) supplemented by:
  - `WM_APP_WAKE`: Sent from Chromium threads via `PostMessageW` to process `EngineEvent` and `HostCommand` queues immediately.
  - `TIMER_CEF_PUMP` (15ms): Keeps CEF's `do_message_loop_work()` responsive cleanly alongside UI animations and video playback.
  - Native DWM Glass (`DWMWA_SYSTEMBACKDROP_TYPE` Dark/Mica/Acrylic attributes) synced whenever appearance look or glass settings change.

## State & Command Routing (`crates/brex_app/src/bridge/mod.rs` & `cef_host.rs`)

- `AppState` holds a `RwLock<AppStateInner>` containing active profile/space/tab IDs, loaded `ProfileDataSnapshot`, `AppSettings`, Omnibox ranker cache, AI chat history, find/dev/style bar flags, and pending agent consent prompts.
- Every UI action arrives in `handle_webview_message` from the `brex://app/` shell (`window.brexChrome`) and updates `AppState`, persists changes transactionally via `ProfileDataManager`, and emits typed `HostCommand`s processed by `CefBrowserBridge`.
- **Profile Management:** Supports `create_profile`, `switch_profile` (saving outgoing snapshot, tearing down outgoing tab HWNDs, loading target profile state & restoring its active tab), and `delete_profile`.
- **Workspace Management:** Full support for Spaces creation/deletion/theme tuning, nested Tab Groups, horizontal/vertical multi-pane `TabSplit` resizing, Better Meetings pairing, AI Deck generation, Pin Folders & Live RSS feeds, and automated tab sleep/archiving (`brex_services::lifecycle`).

## Windows Integration (`crates/brex_win`)

- **DPAPI Cryptography (`brex_win::dpapi`):** Protects stored credentials and AI API keys to the current Windows user account (`CryptProtectData` / `CryptUnprotectData`).
- **Windows Hello (`brex_win::hello`):** Prompts user biometric/PIN consent before revealing plaintext passwords in the UI.
- **Protocol & Capabilities (`brex_win::system`):** Registers `BrexSearchHTML` under `HKCU\Software\Classes` and `StartMenuInternet` without requiring Administrator elevation.
- **Global Launcher Hotkey & File Watchers (`brex_win::hotkeys`, `watchers`):** Registers configurable global hotkey triggers and watches `%USERPROFILE%\Pictures\Screenshots` to surface new captures inside Downloads.
