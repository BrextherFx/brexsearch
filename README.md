# BrexSearch

[![Version](https://img.shields.io/badge/version-1.0.29-3B82F6)](#)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-0078D6)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-37B288.svg)](LICENSE)

A fast, native **Rust + Win32 + WebView2** browser for **Windows 10 & Windows 11 (x64)** — bringing Space/Profile isolation, OKLab color & `0–11` rotary contrast tuning, nestable Tab Groups, Better Meetings & Split Presets, Decks Studio, Shield tracker blocking, DPAPI vault security, and a built-in AI Assistant into a single ~10 MB executable.

---

## Highlights

- **Single-Executable Native Rust Stack**
  - Built directly on Win32 + DWM Acrylic/Mica backdrop + static-linked Edge WebView2 (`WebView2LoaderStatic`), with zero WinUI/XAML or Electron runtime overhead.
  - Resizable from any border or corner down to `280×200` with responsive compact sidebar scaling and re-entrancy-safe modal drag/resize handling.
  - Native Win32 rounded card clipping (`CreateRoundRectRgn` / `SetWindowRgn`) for live web pages and HTML5 video players alongside an `Edge to edge` toggle.

- **Profiles (Spaces), Right-Side Color Popover & Dial to 11**
  - Clean top-of-sidebar `[● Profile ⌄]` switcher, horizontal trackpad/wheel swipe switching, per-Profile Home Themes, per-Profile isolated AI chat history, and per-Profile cookie/sign-in boundaries (`SharesSignIns`).
  - Clicking `[● Profile ⌄]` opens a smooth floating right-side popover beside the sidebar featuring an 8-swatch palette capsule, fluted `0–11` OKLab rotary dial with inset LCD readout and 60 FPS live preview, plus a one-click **Demo Sidebar** loader.
  - **Link Rules (Air Traffic Control):** Rule editor (`contains` / `equals` / `starts with` / `ends with`) plus automatic inline suggestions when moving tabs between Profiles.

- **Complete Arc/Dia-Style Sidebar & Workspace Organization**
  - **Favorite Icon Grid (`.pin-grid`):** Chunky `3×2` rounded top tiles with optional unread badges.
  - **Wide Pinned Rows (`.pin-row-card`):** Full-width pinned cards directly beneath the grid (`Pin as Wide Row`).
  - **Collapsible Pin Folders & Live RSS Feeds:** Nested pin folders and polling Atom/RSS feeds.
  - **Nestable Color-Tinted Tab Groups:** Drag-and-drop arbitrarily deep nested Tab Groups (`Q2 Planning` › `Design Review`) with cycle protection, `Live Work` badges (`PR`, `Issue`, `Notion`, `Figma`, `Doc`, `Linear`), and one-click `Organize Tabs` topic clustering.

- **Better Meetings, Split Presets & Decks Studio**
  - Schedule meetings with a live topbar countdown pill (`Team Sync · 10m`) and one-click Call + Agenda/Notes Split View launch.
  - Save and launch recurring multi-pane **Split Presets**.
  - Turn active workspace tabs or any topic into multi-slide **Decks Studio** presentations with presenter notes and Markdown export.

- **Built-in AI Assistant & DPAPI Encrypted Keys**
  - Accessible directly from the topbar and sidebar footer with an inline **Provider & API Key** bar (`Local Built-in`, Google Gemini, OpenAI, Anthropic, OpenRouter, Ollama, LM Studio).
  - Encrypted API key & credential storage via Windows **DPAPI** (`CryptProtectData`) + **Windows Hello** unlock verification.
  - Streaming SSE/JSON support with a built-in `< 1s` on-device page & workspace analyzer fallback when running offline.
  - Authenticode-verified Named Pipe bridge (`\\.\pipe\SearchAgent`) for external Coding Agents with user consent controls.

- **Appearance, 22 Home Themes & Shield Privacy**
  - Visual **Appearance** (`WINDOW` & `TABS`) settings: Left/Right/Top/Icons-Only layouts, edge hover reveal, `Frosted` / `Liquid` glass with `Transparency` & `Grain` sliders, scroll-progress tabs, and `GhostWhite` Light / `Midnight` Dark looks.
  - **Home Page (`HomeNewTabView`):** Editorial greeting pill, `Ctrl+L` glass search bar, Recent/Favorites tiles, and a 22-theme gallery (`Northern Lights`, `Aurora Mesh`, `Alpine Dawn`, `Sakura Bloom`, `Deep Ocean`, `Cyberpunk Grid`, `Volcanic Ember`, `Golden Hour`, `Paper Editorial`, gradients, solids, and sticker packs).
  - **Privacy & Migration:** Ad/tracker & YouTube telemetry blocker (`Shield`), click-tracker query stripping (`fbclid`, `gclid`, `msclkid`, etc.), `Sec-GPC: 1`, HTTPS-First, interactive `Site Veil` element hiding, per-site CSS (`Site Styles`), `Dusk` darkening, one-click Folder Sync, and full import from Chrome, Edge, Brave, Vivaldi, Opera, Arc (`StorableSidebar.json`), Firefox, Zen, HTML bookmarks, CSV passwords, and `.jsonlz4`.

---

## Repository Structure

```text
BrexSearch/
├── Cargo.toml                  # Workspace manifest (v1.0.29)
├── LICENSE                     # MIT License
├── README.md
├── assets/icons/               # Application icons (.ico / .png)
├── crates/
│   ├── brex_core/              # Models, settings, OKLab color wash, Omnibox ranker, Shield & parsers
│   ├── brex_data/              # Atomic JSON profile store, SQLite favicon cache, DPAPI vault, importers
│   ├── brex_services/          # AI SSE/JSON client & offline analyzer, CRX3 extensions, RSS, sync, sleep
│   ├── brex_win/               # Win32 DPAPI, Windows Hello, HotKeys, Authenticode, Named Pipes & scripts
│   └── brex_app/               # Win32 main host, WebView2 multi-pane compositor, embedded UI & bridge
├── dist/CHECKSUMS.txt          # SHA-256 digests for release binaries & installers
├── docs/                       # Architecture, QA bug log, release notes, build & user guides
└── installer/BrexSearchSetup.iss
```

---

## Prerequisites & Building from Source

### Requirements
- **Windows 10 or Windows 11 (x64)**
- **Rust toolchain** (`rustup` stable MSVC, `x86_64-pc-windows-msvc`)
- **Visual Studio C++ Build Tools / Windows 10+ SDK**
- **Microsoft Edge WebView2 Runtime** (preinstalled on Windows 11; bundled evergreen bootstrapper on Windows 10)
- **Inno Setup 6** *(optional, only needed to compile `BrexSearchSetup-*.exe`)*

### Build & Test Commands

```powershell
# Run all unit & integration tests across the workspace
cargo test --workspace

# Build optimized standalone executable (target\release\BrexSearch.exe)
cargo build --release --workspace
```

### Build Windows Installer (Optional)

```powershell
& "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe" installer\BrexSearchSetup.iss
```

---

## Documentation
- [Release Notes](docs/RELEASE_NOTES.md)
- [QA Bug Report & Resolution Log](docs/BUG_REPORT.md)
- [Build Instructions](docs/BUILD_INSTRUCTIONS.md)
- [Installation Guide](docs/INSTALLATION_GUIDE.md)
- [Windows Architecture](docs/WINDOWS_ARCHITECTURE.md)

---

## License

Licensed under the [MIT License](LICENSE).
