# BrexSearch Roadmap

BrexSearch 2.0 established the foundational standalone Chromium CEF runtime, Rust multi-crate backend, React/TypeScript shell, and versioned SQLite persistence layer. Planned post-2.0 milestones:

## 2.1 — Engine & Media Refinements
- Full CEF Extensions (`chrome.tabs`, `chrome.storage`, toolbar action popups) runtime bridging beyond MV3 content-script & declarativeNetRequest injection.
- Native Download Manager pause / resume / cancel callbacks wired directly from React buttons to `CefDownloadItemCallback`.
- GPU acceleration diagnostics page (`search://gpu`) reporting live Chromium compositing backend status.

## 2.2 — Installer Auto-Updater & Delta Sync
- Differential installer patches / automatic CEF runtime channel updates via `UpdateChecker`.
- End-to-end encrypted (`XChaCha20-Poly1305` + user passphrase or Windows Hello key-wrap) cloud/folder sync snapshots built atop `brex_sync`.

## 2.3 — Developer & Multi-Window Enhancements
- Multi-window React chrome synchronization sharing pinned favorites across windows (`same_tabs_in_every_window`).
- Dedicated native Picture-in-Picture / Little Window host using borderless popup `ChromiumHost` containers.
- Automated Playwright / WebDriver / CDP UI end-to-end test harness driving `brex://app/` over remote debugging port in CI.
