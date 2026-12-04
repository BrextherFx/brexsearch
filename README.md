# BrexSearch v1.0.37

**BrexSearch v1.0.37** is a standalone, Chromium-powered native Windows desktop browser built with **Rust**, **Chromium Embedded Framework (CEF)**, **Win32/DWM**, **SQLite**, **React**, and **TypeScript**.

Instead of depending on Microsoft Edge WebView2, BrexSearch bundles its own multi-process, hardware-accelerated Chromium runtime (`158.0.6+g23f1736+chromium-158.0.8127.89`) directly inside the application package.

## Highlights

- **Standalone Chromium Engine (`crates/brex_chromium`):** Uses CEF `bootstrap.exe` (`BrexSearch.exe`) + `BrexSearch.dll` (`RunWinMain`) with Chromium's Windows sandbox enabled across browser, GPU, utility, and renderer processes.
- **Modular React + TypeScript Shell (`frontend/`):** Runs natively on the privileged `brex://app/` custom scheme, strictly separated from untrusted web pages (`window.brexChrome` vs. `window.brexPage`).
- **Arc-Inspired Onboarding & Vertical HoloSpot 3D Work ID (`WelcomeModal`, `BrexMemberIdCard`):** 4-step first-run setup configuring look (`Eclipse Noir`, `Zenith Ivory`, `Horizon Blue`), workspace defaults, Privacy Shield & AI, followed by collecting **First Name**, **Age**, and **Role** onto a vertical brushed-metal WebGL2 diffraction-grating Work ID card (`Holo Chrome` & `Holo Dark` finishes, front/back flip, capability stamps, and barcode) accessible from TopBar (**Profiles & Member ID**), **Settings › General**, and Setup.
- **Generative Orbital Home Wallpapers (`OrbitalWallpaper`, `HOME_THEME_PRESETS`):** Clean uncluttered Home Screen hero featuring high-DPI procedural orbital stipple-ring artworks (`Eclipse Noir`, `Zenith Ivory`, `Terracotta Orbit`, `Lunar Slate`) paired with adaptive contrast and live theme switching.
- **Workspaces & Productivity:** Right-anchored OKLab `0–11` rotary Space contrast & color controller (`SpacesDialModal`), 8 paired swatches + custom colors, Auto/Dark/Light mode, interactive Split Views (2–4 panes with inline autotype search & draggable dividers), 4-column Sidebar Favorites grid + collapsible `Read Later` / custom folders, one-click Demo Workspace, Better Meetings (Call + Notes split pairing), and wide unclipped **Decks Studio** (`880px`) slide deck generator.
- **AI Assistant & DPAPI Vault (`brex_services`, `brex_data`):** Built-in Local Offline Workspace Analyzer alongside Google Gemini, OpenAI, Anthropic Claude, OpenRouter, Ollama, and LM Studio with Windows DPAPI key encryption (`Saved in Vault` status badges & `Test` diagnostics) and unified Win32 message-loop UI wakeups.
- **Privacy & Security (`crates/brex_security`):** Windows DPAPI encrypted vault (`vault.dat`), Windows Hello reveal gate, BrexSearch Shield tracker/ad domain blocker, click-tracker stripping, `Sec-GPC: 1`, HTTPS-First upgrades, per-profile/per-space/incognito `CefRequestContext` cookie isolation, and signed coding-agent Named Pipe access control.
- **Relational SQLite Persistence (`crates/brex_data`):** Versioned WAL SQLite database (`brexsearch.db`) with automatic one-time migration and safety backup (`legacy_json_backup/`) from earlier v1.0.36 JSON snapshots.

## What's New & Fixed in v1.0.37

### New Features
- **Standalone Chromium CEF Runtime & Rust Multi-Crate Architecture:** Migrated from WebView2 to bundled Chromium `158` (`brex_chromium`, `brex_browser`, `brex_ipc`, `brex_profiles`, `brex_security`, `brex_downloads`, `brex_extensions`, `brex_sync`, and SQLite storage `brexsearch.db`).
- **Modular React 19 + TypeScript UI (`frontend/`):** Replaced monolithic embedded HTML/JS/CSS with structured TypeScript components and Zustand state sync across all internal `search://*` pages (`settings`, `bookmarks`, `history`, `downloads`, `passwords`, `importing`, `whatsnew`).
- **Arc-Style Onboarding & Vertical WebGL2 HoloSpot Work ID Pass:** Guides new users through theme, workflow, privacy, and AI setup, then mints a vertical brushed-metal WebGL2 diffraction-grating ID card (`First Name`, `Age`, `Role`, `Holo Chrome` / `Holo Dark`, front/back flip) accessible via the **Profiles & Member ID** TopBar icon and **Settings › General**.
- **Generative Orbital Home Wallpapers (`OrbitalWallpaper`):** Added `Eclipse Noir` (default), `Zenith Ivory`, `Terracotta Orbit`, and `Lunar Slate` procedural stipple-ring artworks with clean minimal Home composer framing.
- **Right-Side Theme & Space Color Studio:** Floating top-right `.space-popover` with aligned `0–11` notched rotary dial, 60fps Pointer Capture preview, custom hex color picker, and glass tint slider.
- **Sidebar Organizer & Demo Workspace:** Compact 4-column Favorites grid, `Read Later` & custom Sidebar folders, `Save to Read Later` actions, bottom AI Assistant toggle, and `Load Demo Workspace`.

### Bug Fixes & Polish
- **Home Hero & TopBar Address Bar Fixes:** Removed cluttered Home promo badge and marketing tagline over wallpapers, restored TopBar address pill & `Ctrl+L` click-to-open Omnibox on all `search://*` internal pages, wired the `hideProfileButton` TopBar icon, and fixed light-paper label contrast in Theme Gallery and Settings › Appearance.
- **AI Assistant Key Persistence & Responsiveness:** Fixed DPAPI vault save/clear return handling and camelCase IPC key messages (`Saved in Vault` / `Needs Key`), added 350ms local-discovery timeout & fast built-in analyzer fallback (`Local`), stripped Gemini `"models/"` prefix normalization, and unified `CefPumpTick | Wake` in the Win32 loop so async replies never stall.
- **Split View Rendering & Search Focus:** Normalized fractional Rust pane sizes (`[0.5, 0.5]`) into percentages so Split panes render evenly at 50/50 instead of collapsing; styled `.home-search-input` cleanly with transparent glass backdrop and made `.home-autotype-dropdown.dark` opaque (`#181b24`) to stop text bleed-through; focused inline Split pane inputs directly instead of blocking them with `OmniboxModal`.
- **Autotype & Filename Classification:** Fixed `z-index` layering on `.home-composer-wrap` / `.home-autotype-dropdown` over quick tiles and ensured dot-containing tech terms (`next.js`, `vue.js`, `main.rs`) route to web search instead of DNS errors.
- **Decks Studio & Chrome Layout:** Overrode `.modal-card` max-width clamp so `.deck-modal-card` opens at full `880px` without clipping `Delete`, deduplicated hovered link bubbles across live web frames (`!isLiveWebUrl`), and enforced `white-space: nowrap` on `.btn` controls across Settings, Extensions, Bookmarks, History, Downloads, and Passwords.
- **Installer & Binary Hardening:** Updated PE metadata, manifests, SHA-256 checksums, Inno Setup installer (`BrexSearchSetup-1.0.37-win-x64.exe`), portable archive (`BrexSearch-1.0.37-win-x64-portable.zip`), and Windows Defender verification via `scripts/build-release.ps1`.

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
