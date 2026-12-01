# BrexSearch Test & Verification Results (v1.0.22)

**Test Date:** 2026-11-29  
**Host Platform:** Windows x64 (`stable-x86_64-pc-windows-msvc`, `rustc 1.100.0`, `cargo 1.100.0`, Inno Setup `6.7.3`)

## 1. Automated Rust Workspace Tests (`cargo test --workspace`)
Result: **19 passed, 0 failed, 0 ignored**

| Crate | Binary / Suite | Passed | Failed |
|---|---|---:|---:|
| `brex_core` | `tests/core_tests.rs` | 7 | 0 |
| `brex_data` | `tests/data_tests.rs` | 3 | 0 |
| `brex_services` | `tests/services_tests.rs` | 4 | 0 |
| `brex_win` | `tests/win_tests.rs` | 3 | 0 |
| `brex_app` | `src/bridge/mod.rs` unit tests | 2 | 0 |
| **Total** | | **19** | **0** |

## 2. Live Executable & Visual Verification (`target\release\BrexSearch.exe`)
- **Release Build (`cargo build --release --workspace`):** Succeeded with **0 compiler warnings and 0 errors** in `57.44s`; static-linked output size `10,530,304` bytes (`10.04 MB`).
- **Process Startup & Window Geometry:** Created visible `BrexSearch.MainWindow` (`1320x860` pixels), `0` Windows Application Event Log crash events (`Level=2`).
- **Live Visual & Interactive Input Inspection (`PrintWindow PW_RENDERFULLCONTENT` + Win32 `PostMessageW`):**
  - Inspected redesigned `ArcInstaller`-inspired Welcome modal (`qa_arc_welcome.png`): `20px` squircle `S` mark card, `"Time for a calmer web."`, rotating status micro-copy pill, `2px`/`4px` signature progress bar, `Midnight Dark` / `GhostWhite Light` selector.
  - Inspected `GhostWhite Light` appearance mode (`qa_arc_light_home.png`, `qa_arc_light_omnibox.png`, `qa_arc_google.png`): `#F8F8FF` GhostWhite translucent surface, `#D3D3D3` neutral borders, OKLab daylight wash, multi-character Omnibox `"rust lang"` input without overwrite, live Google Search rendering, active sidebar `2px`/`4px` loading bar (`#sidebar-loading-track`), and crisp letter monogram favicon fallbacks.
  - Inspected friendly navigation error recovery (`qa_arc_error_card.png`) on `https://nonexistent-brexsearch-test.invalid`: `#stage-error-card` surfaced cleanly above the hidden child pane (`"We couldn't open that page"` with `Dismiss`, `Search Google`, and `Try Again` actions).
- **Single-Instance IPC (`SingleInstancePipe`):** Forwarding URLs returned immediately and navigated cleanly in the running instance.
- **Graceful Exit (`WM_CLOSE` to `BrexSearch.MainWindow`):** Exited cleanly with `ExitCode = 0` (`EXIT_1=0`, `EXIT_2=0`) and persisted workspace state (`settings.json`, `Profiles\...\session.json`, `favicons.db`).

## 3. Installer & Distribution Verification
- **Inno Setup Compiler (`ISCC.exe` 6.7.3):** Built `BrexSearchSetup-1.0.22-win-x64.exe` (`5,212,003` bytes / `4.97 MB`).
- **Portable Archive (`Compress-Archive`):** Built `BrexSearch-1.0.22-win-x64-portable.zip` (`4,096,620` bytes / `3.91 MB`).
- **Repeatable Silent Install -> In-Place Upgrade -> Uninstall Test (`BrexSearchSetup-1.0.22-win-x64.exe`):**
  - Fresh silent install (`/VERYSILENT /SUPPRESSMSGBOXES /NORESTART`): `ExitCode = 0`, installed `BrexSearch.exe` verified present.
  - In-place silent re-install over existing folder: `ExitCode = 0`.
  - Silent uninstall (`unins000.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART`): `ExitCode = 0`, executable cleanly removed (`UsePreviousPrivileges=no` + `PrivilegesRequired=lowest` resolved `BRX-010`).
