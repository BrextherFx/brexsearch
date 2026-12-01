# BrexSearch Features Implementation Status

Tracking verified implementation status across `brex_core`, `brex_data`, `brex_services`, `brex_win`, and `brex_app`.

| Subsystem | Status | Tests / Verification |
|---|---|---|
| Core Models & `AppSettings` (`brex_core::models`) | Implemented & Verified | Serialization roundtrips + Arc preset verified (`brex_core` + `brex_app` tests) |
| OKLab Color Engine & Official Swatches (`brex_core::color`) | Implemented & Verified | `oklab_roundtrip_and_adaptive_wash` passed (`7/7` `core_tests`) |
| Command Registry & Shortcuts (`brex_core::commands`) | Implemented & Verified | Bound cleanly to Chrome UI & WebView2 `AcceleratorKeyPressed` |
| Omnibox Ranker & Fuzzy Search (`brex_core::search`) | Implemented & Verified | `omnibox_ranker_fuzzy_matching_and_site_prefix` passed |
| Shield, Click Tracker Stripper, URL Classifier, Prompt Injection (`brex_core::security`) | Implemented & Verified | 4 dedicated unit tests passed + active Chromium `WebResourceRequested` & `NavigationStarting` hooks |
| Parsers (`Crx3`, `Markdown`, `MozLz4`, `NetscapeBookmarks`, `PasswordCsv`, `RssAtom`) (`brex_core::parsing`) | Implemented & Verified | `parsers_bookmarks_csv_rss_crx_mozlz4` passed |
| Atomic Store (BOM-safe), DPAPI Vault, SQLite Favicon DB, Multi-browser Importers (`brex_data`) | Implemented & Verified | `3/3` tests passed in `data_tests` + `TabItem` backwards compatibility & live persistence verified |
| AI Client, Suggester, RSS Poller, Extensions, Lifecycle, Folder Sync (`brex_services`) | Implemented & Verified | `4/4` tests passed in `services_tests` |
| Win32 DPAPI, Hello, Global Hotkey, Pipes, Agent IPC, Authenticode, Protocol Reg, Scripts (`brex_win`) | Implemented & Verified | `3/3` tests passed in `win_tests` + live `SingleInstancePipe` forwarding verified (`ExitCode=0`) |
| Native Win32 Window Manager & Multi-WebView2 UI Shell (`brex_app`) | Implemented & Verified | `2/2` tests passed + ArcInstaller-inspired Welcome, GhostWhite Light/Dark, Omnibox, Loading Pill, Error Recovery & `WM_CLOSE` (`ExitCode=0`) |
| Release Binary, Inno Setup Installer & Checksums | Built & Verified | `BrexSearch.exe` (10.04 MB), `BrexSearchSetup-1.0.22-win-x64.exe` (4.97 MB), Portable ZIP (3.91 MB) + repeatable silent install/upgrade/uninstall (`ExitCode=0`) |
