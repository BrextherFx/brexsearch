# BrexSearch QA Test Plan (v1.0.22)

## 1. Automated Unit & Integration Suite (`cargo test --workspace`)
- **`brex_core` (7 tests):** OKLab conversion & adaptive wash, Shield request & YouTube ad blocking, click tracker stripping (`fbclid`, `gclid`, preserving `utm_*`), fuzzy Omnibox ranking & `gh `/`yt ` site prefixes, HTTPS-First + `mailto:` webmail composition, Netscape HTML / Password CSV / RSS-Atom / CRX3 / MozLz4 codecs, prompt-injection detection & safe HTML Markdown rendering.
- **`brex_data` (2 tests):** `ProfileDataManager` & DPAPI-backed `VaultStore` roundtrip, Chromium/Arc `StorableSidebar.json` + Bookmarks import.
- **`brex_services` (4 tests):** AI SSE chunk extraction & provider endpoints, Tab sleep/archive lifecycle policy (`is_on_battery` & protection flags), OpenSearch suggestion parsing + extension pattern matching + semver comparison, Folder Sync snapshot merge.
- **`brex_win` (3 tests):** Global hotkey shortcut parsing + Windows power status + registry probing, real Win32 DPAPI protect/unprotect roundtrip + 16 embedded JS/CSS scripts, real Windows Named Pipe single-instance argument forwarding.
- **`brex_app` (2 tests):** URL normalization + Split View creation/closure + archive/reopen closed tab + keyword navigation, Arc Setup preset toggle/undo + per-Space sign-in isolation state mutations.

## 2. Live Runtime & Visual QA Matrix
1. **Cold Startup & Window Chrome:** Launch release `BrexSearch.exe`, verify DWM frame, window title (`BrexSearch`), non-zero client area (`1320x860`), zero Windows Application crash events (`EventID 1000`).
2. **Home New Tab & Theme Backdrop:** Verify Northern Lights SVG/CSS ambient backdrop, Georgia serif header, rounded search input, wrapped site pill badges, crisp bottom-right `Theme` button, and vector footer controls.
3. **Internal Pages (`search://settings`):** Forward `search://settings` to running instance, verify all 12 Settings categories render with bound toggles/dropdowns.
4. **Live WebView2 Child Composition:** Forward `https://example.com`, verify Z-order (`pane_wv` `Chrome_WidgetWin_0` sits cleanly above `chrome_wv` shell), verify Title/Favicon monogram update & crisp webpage painting inside Stage Card bounds.
5. **Single-Instance IPC Forwarding:** Invoke secondary `BrexSearch.exe <url>` processes, confirm immediate forwarding (`ExitCode = 0`) without spawning duplicate browser instances.
6. **Clean Shutdown:** Send `WM_CLOSE` (`0x0010`) to `BrexSearch.MainWindow`, verify clean session persistence and process exit (`ExitCode = 0`) within `< 6s`.
7. **End-to-End Packaging & Installer QA:** Build Inno Setup installer (`BrexSearchSetup-1.0.22-win-x64.exe`) and Portable ZIP, run `/VERYSILENT` install to sandbox folder, launch installed `BrexSearch.exe`, verify `WM_CLOSE` (`ExitCode = 0`), run `/VERYSILENT` uninstaller (`ExitCode = 0`).
