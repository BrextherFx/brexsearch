# BrexSearch 2.0

**BrexSearch 2.0** is a standalone, Chromium-powered native Windows desktop browser built with **Rust**, **Chromium Embedded Framework (CEF)**, **Win32/DWM**, **SQLite**, **React**, and **TypeScript**.

Unlike earlier v1.0.x builds that depended on Microsoft Edge WebView2, BrexSearch 2.0 bundles its own multi-process, hardware-accelerated Chromium runtime (`158.0.6+g23f1736+chromium-158.0.8127.89`) directly inside the application package.

## Highlights

- **Standalone Chromium Engine (`crates/brex_chromium`):** Uses CEF `bootstrap.exe` (`BrexSearch.exe`) + `BrexSearch.dll` (`RunWinMain`) with Chromium's Windows sandbox enabled across browser, GPU, utility, and renderer processes.
- **Modular React + TypeScript Shell (`frontend/`):** Runs natively on the privileged `brex://app/` custom scheme, strictly separated from untrusted web pages (`window.brexChrome` vs. `window.brexPage`).
- **Arc-Inspired Startup & Vertical HoloSpot 3D Work ID (`WelcomeModal`, `BrexMemberIdCard`):** 4-step first-run onboarding configuring look (`Eclipse Noir`, `Zenith Ivory`, `Horizon Blue`), workspace defaults, Privacy Shield & AI, followed by personalizing **First Name**, **Age**, and **Role** onto a vertical WebGL2 diffraction-grating metallic Work ID card (`Holo Chrome` & `Holo Dark` finishes with brushed micro-scratch specular lighting, radial hourglass prism foil, flip back pass, and barcode) accessible anytime from Home, Profiles, and Settings.
- **Generative Orbital Home Wallpapers (`OrbitalWallpaper`, `HOME_THEME_PRESETS`):** High-DPI canvas stippled orbital artwork (`Eclipse Noir`, `Zenith Ivory`, `Terracotta Orbit`, `Lunar Slate`) paired with adaptive hero contrast and theme switcher on Home Pages.
- **Workspaces & Productivity:** Right-anchored OKLab `0–11` rotary Space contrast & color controller (`SpacesDialModal`), 8 paired swatches + custom colors, Auto/Dark/Light mode, interactive Split Views (2–4 panes with inline autotype search & draggable dividers), 4-column Sidebar Favorites grid + collapsible `Read Later` / custom folders, one-click Demo Workspace, Better Meetings (Call + Notes split pairing), and wide unclipped **Decks Studio** (`880px`) slide deck generator.
- **AI Assistant & DPAPI Vault (`brex_services`, `brex_data`):** Built-in Local Offline Workspace Analyzer alongside Google Gemini, OpenAI, Anthropic Claude, OpenRouter, Ollama, and LM Studio with Windows DPAPI key encryption (`Saved in Vault` status badges & `Test` diagnostics) and unified Win32 message-loop UI wakeups.
- **Privacy & Security (`crates/brex_security`):** Windows DPAPI encrypted vault (`vault.dat`), Windows Hello reveal gate, BrexSearch Shield tracker/ad domain blocker, click-tracker stripping, `Sec-GPC: 1`, HTTPS-First upgrades, per-profile/per-space/incognito `CefRequestContext` cookie isolation, and signed coding-agent Named Pipe access control.
- **Relational SQLite Persistence (`crates/brex_data`):** Versioned WAL SQLite database (`brexsearch.db`) with automatic one-time migration and safety backup (`legacy_json_backup/`) from BrexSearch 1.0.36 JSON snapshots.

## What's Changed, New & Fixed in v2.0

### New Features
- **Chromium CEF Multi-Process Runtime:** Replaced WebView2 dependency with bundled Chromium `158` (`brex_chromium` + CMake C/C++ shim) supporting hardware acceleration, isolated `CefRequestContext` profiles/spaces, and full DevTools.
- **React 19 + TypeScript + Vite UI Architecture (`frontend/`):** Replaced monolithic embedded HTML/JS/CSS with typed components (`features/tabs`, `spaces`, `profiles`, `bookmarks`, `history`, `downloads`, `passwords`, `settings`, `extensions`, `appearance`, `ai`, `decks`, `meetings`) and Zustand state synchronization.
- **Arc-Style Onboarding & Vertical HoloSpot 3D Work ID Pass:** New first-run wizard collects theme, workflow, privacy/AI preferences, and lets users mint a vertical brushed-metal WebGL2 diffraction-grating Work ID card with **First Name**, **Age**, and **Role** (`Holo Chrome` & `Holo Dark` finishes, Front & Back flip, etched divider rows, biomorphic metaball motif, home greeting pill, Settings & Profiles pass preview).
- **Generative Orbital Home Wallpapers (`OrbitalWallpaper`):** Added `Eclipse Noir`, `Zenith Ivory`, `Terracotta Orbit`, and `Lunar Slate` procedural stipple-ring artworks with subtle orbital spheres and adaptive hero contrast.
- **Right-Side Theme & Space Color Studio:** Floating top-right `.space-popover` with aligned `0–11` notched rotary dial, 60fps Pointer Capture preview, custom hex color picker, and glass tint slider.
- **Sidebar Organizer & Demo Workspace:** Compact 4-column Favorites grid, `Read Later` / custom Sidebar folders, `Save to Read Later` tab actions, bottom AI Assistant toggle, and `Load Demo Workspace`.

### Bug Fixes & Polish
- **AI Assistant Key Persistence & Responsiveness:** Fixed DPAPI vault save/clear return handling and camelCase IPC key messages (`Saved in Vault` / `Needs Key`), added 350ms local-discovery timeout & fast built-in analyzer fallback (`Local`), stripped Gemini `"models/"` prefix normalization, and unified `CefPumpTick | Wake` in the Win32 loop so async replies never stall.
- **Split View Rendering & Search Focus:** Normalized fractional Rust pane sizes (`[0.5, 0.5]`) into percentages so Split panes render evenly at 50/50 instead of collapsing; styled `.home-search-input` cleanly with transparent glass backdrop and made `.home-autotype-dropdown.dark` opaque (`#181b24`) to stop text bleed-through; focused inline Split pane inputs directly instead of blocking them with `OmniboxModal`.
- **Autotype & Filename Classification:** Fixed `z-index` layering on `.home-composer-wrap` / `.home-autotype-dropdown` over quick tiles and ensured dot-containing tech terms (`next.js`, `vue.js`, `main.rs`) route to web search instead of DNS failure pages.
- **Decks Studio & Chrome Layout:** Overrode `.modal-card` max-width clamp so `.deck-modal-card` opens at full `880px` without clipping the `Delete` control, deduplicated hovered link bubbles across live web frames (`!isLiveWebUrl`), and enforced `white-space: nowrap` on `.btn` controls across Settings, Extensions, Bookmarks, History, Downloads, and Passwords.
- **Installer & Binary Hardening:** Bundle PE metadata, manifests, SHA-256 checksums, NSIS/Inno installer (`BrexSearchSetup-2.0.0-win-x64.exe`), and Defender clean verification via `scripts/build-release.ps1`.

## Quick Build (Windows 11/10 x64)

Prerequisites: Rust (`rustc`), MSVC Build Tools / Windows SDK (`rc.exe`), CMake & Ninja (bundled or in `PATH`), Node.js & npm, and Inno Setup 6 (`ISCC.exe` for installer builds).

```powershell
cd BrexSearch
.\scripts\fetch-cef.ps1
Push-Location frontend; npm install; npm run build; Pop-Location
cargo test --workspace
cargo build --release -p brex_app
```

For full installer + portable ZIP packaging, run:

```powershell
.\scripts\build-release.ps1
```

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [Chromium / CEF Integration](docs/CHROMIUM_INTEGRATION.md)
- [React & TypeScript Frontend](docs/FRONTEND.md)
- [Rust & Win32 Backend](docs/BACKEND.md)
- [Security & Isolation Model](docs/SECURITY.md)
- [SQLite Schema & Migrations](docs/DATABASE.md)
- [Build & Installer Guide](docs/BUILD.md)
- [Testing & Verification](docs/TESTING.md)
- [Feature Inventory](docs/FEATURES.md)
- [Architecture Audit](docs/ARCHITECTURE_AUDIT.md)
- [Roadmap](docs/ROADMAP.md)
