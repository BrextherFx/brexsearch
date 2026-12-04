# BrexSearch v1.0.39

**BrexSearch v1.0.39** ships **BrexSearch** for **Windows Desktop** (standalone **Chromium 158 / CEF** + **Rust** + **React/TypeScript**) and **Android** (native **Kotlin** + **Jetpack Compose** + **Material 3**).

On Windows, instead of depending on Microsoft Edge WebView2, BrexSearch bundles its own multi-process, hardware-accelerated Chromium runtime (`158.0.6+g23f1736+chromium-158.0.8127.89`). On Android (`android/`), BrexSearch delivers a frosted orbital browser powered by Chromium WebView, hardware-backed Android Keystore encryption, real-time ad/tracker blocking, a full Software & Browser Management Hub, a 4-step Setup Guide, and an interactive 3D HoloSpot Member ID Card.

## Highlights

- **Cross-Platform Desktop + Native Android (`BrexSearch.exe` + `BrexSearch-Android`):** Shared design language across Windows Chromium (`crates/` + `frontend/`) and Android Compose (`android/`).
- **Standalone Chromium Engine on Windows (`crates/brex_chromium`):** Uses CEF `bootstrap.exe` (`BrexSearch.exe`) + `BrexSearch.dll` (`RunWinMain`) with Chromium's Windows sandbox enabled across browser, GPU, utility, and renderer processes.
- **BrexSearch Shield & Ad Blocker (Windows & Android):** Network-level ad, analytics, social pixel, cryptominer, cookie-nag, and YouTube ad telemetry interception, cosmetic CSS hiding, Click-Tracker URL stripping (`fbclid`, `gclid`, `ttclid`), HTTPS-First upgrades, per-site whitelists, custom domain blocklists, and live interception logs.
- **Arc-Inspired Setup Guide & Interactive 3D HoloSpot Member ID (`WelcomeModal`, `SetupGuideOverlay`, `BrexMemberIdCard`):** 4-step first-run onboarding configuring look (`Eclipse Noir`, `Zenith Ivory`, `Terracotta Orbit`, `Lunar Slate`, `Horizon Blue`), workspace navigation, Shield & AI, followed by minting a personal brushed-metal holographic ID card (`First Name`, `Age`, `Role`, `Holo Chrome` / `Holo Dark`, 3D tilt, front/back flip, capability stamps, and PNG card share on Android) revealed right after setup completes.
- **Generative Orbital Home Wallpapers (`OrbitalWallpaper`):** Crisp procedural orbital stipple-ring artworks (`Eclipse Noir`, `Zenith Ivory`, `Terracotta Orbit`, `Lunar Slate`) paired with adaptive contrast and live theme switching.
- **OKLab Workspaces & Software Management:** Perceptual OKLab `0–11` rotary Space contrast & color dial, 8 paired swatches + custom colors, Auto/Dark/Light mode, interactive Split Views with draggable dividers, 4-column Favorites grid + `Read Later` / custom folders, Userscripts & Content Extensions engine, Site Permissions & Cache/Storage Cleaner, Biometric/Keystore Password Vault, Downloads & History managers, Offline + Cloud AI Assistant, and JSON workspace backup.

## What's New & Fixed in v1.0.39

### Bug Fixes (Android UI & Theme Contrast)
- **Navigation Bar & Translucent Surface Content Color Fix (`MainActivity.kt`, `OverlaysAndSheets.kt`, `HomeScreen.kt`, `ManagementHubScreen.kt`, `SpaceColorStudioSheet.kt`):** Fixed Material 3 `Scaffold(containerColor = Color.Transparent)` falling back to black `LocalContentColor` inside semi-transparent frosted glass Surfaces — restoring bright, crisp contrast on the omnibox URL label, Shield blocked count badge, navigation arrows (`Back`, `Forward`, `Home`, `Reload`), Management (`Tune`) button, `MoreVert` menu, suggestion rows, AI chat bubbles, and Space pills across both Dark and Light themes.
- **Dynamic Edge-to-Edge System Bars & Setup Overlay Dark Lock (`MainActivity.kt`, `SetupGuideModal.kt`):** Synchronized Android status/navigation bar icon brightness dynamically with the active Dark/Light theme and locked `SetupGuideOverlay` / `MintedIdCelebrationOverlay` to high-contrast dark `MaterialTheme` tokens even when previewing light orbital wallpapers (`Zenith Ivory`, `Terracotta Orbit`).
- **Home Card & Icon Polish (`HomeScreen.kt`, `OverlaysAndSheets.kt`):** Decoupled Home glass card foreground/background contrast from dark vs. light wallpapers and updated Material icons cleanly to `AutoMirrored` variants.

### BrexSearch for Android (`android/`, `com.brexther.brexsearch`)
- **Native Jetpack Compose & Material 3 Glass UI:** Edge-to-edge mobile shell with generative **Orbital Wallpapers** (`OrbitalWallpaper.kt`), ergonomic bottom Arc pill or top classic address bar toggle, Split View panes with draggable divider, and Reader Mode with adjustable font sizing and sepia/dark paper themes.
- **BrexSearch Shield Ad & Tracker Blocker (`ShieldEngine.kt`, `WebViewHostManager.kt`):** Hooks directly into Android `WebViewClient.shouldInterceptRequest` (`Off` / `Standard` / `Strict` levels), strips click trackers (`ClickTrackerStripper`), upgrades `http://` to `https://` (`UrlClassifier`), hides cosmetic ad containers & cookie banners, mutes/skips YouTube pre-rolls, and shows live blocked counts + per-host interception feeds.
- **4-Step Setup Guide & Immediate Minted ID Card Reveal (`SetupGuideModal.kt`, `BrexMemberIdCard.kt`):** Guides users through Look & Wallpaper -> Navigation & Demo Workspace -> Shield, Dusk & AI -> Identity (`First Name`, `Age`, `Role`), then immediately unveils their interactive 3D tiltable & flippable holographic Member ID Pass (using AGSL `RuntimeShader` on Android 13+ with Canvas shader fallback on Android 8–12 and native PNG share export).
- **9-Module Software & Browser Control Center (`ManagementHubScreen.kt`):**
  1. **Shield & Ad Blocker:** Protection level, lifetime blocked counter & bandwidth saved, custom blocklists, site whitelist, live traffic log.
  2. **Spaces & Tab Manager:** Standard & Private (Incognito) Spaces, OKLab `0–11` rotary tint dial (`SpaceColorStudioSheet`), tab pin/mute/sleep idle tabs, reopen closed tabs, `Load Demo Workspace`.
  3. **Software & Userscripts Engine:** Toggle built-in extensions (*Cookie Banner Auto-Dismiss*, *Mobile Layout & Anti-Nag Guard*, *YouTube Ad & Shelf Suppressor*) or install custom JS/CSS userscripts per domain.
  4. **Site Permissions & Storage Cleaner:** Live measured WebView/Cache size, selective Cache / Cookie / Site Storage wipe, and per-host JavaScript, Cookie, Dusk Dark Mode, and Desktop Mode controls.
  5. **Bookmarks & Read Later Manager:** Folders, 4-column Favorites editor, quick add/star/delete.
  6. **History & Activity Timeline:** Searchable domain history with 1-tap Clear Last Hour / Clear All.
  7. **Downloads Manager:** Routes web downloads through Android `DownloadManager` with tracking list.
  8. **AES-256 Encrypted Password Vault (`VaultStorage.kt`):** Hardware-backed Android Keystore `EncryptedSharedPreferences`, optional `BiometricPrompt` lock, password generator, and clipboard copy.
  9. **Settings, AI Assistant Vault & JSON Backup:** Built-in Local Offline Page Summarizer + Keystore-encrypted keys for Gemini, OpenAI, Anthropic Claude, OpenRouter & Ollama (`Saved in Android Keystore` + `Test` diagnostics), Setup Guide relaunch, and full workspace JSON export.
- **Release Packaging Hardening:** Added complete R8 ProGuard keep/dontwarn rules (`proguard-rules.pro`) for Tink crypto annotations so minified release APKs build cleanly.

### Desktop Alignment (`v1.0.39`)
- Synchronized desktop workspace manifests (`Cargo.toml`, `frontend/package.json`, `BrexSearchSetup.iss`, `crates/brex_app/build.rs`), Member ID card labels (`V1.0.39`), and `What's New` headings to `v1.0.39`.

## Quick Build

### Windows 11/10 x64
Prerequisites: Rust (`rustc`), MSVC Build Tools / Windows SDK (`rc.exe`), CMake & Ninja, Node.js & npm, and Inno Setup 6 (`ISCC.exe` for installer builds).

```powershell
cd BrexSearch
.\scripts\fetch-cef.ps1
Push-Location frontend; npm install; npm run build; Pop-Location
cargo test --workspace
cargo build --release -p brex_app
```

For full Windows installer + portable ZIP packaging:

```powershell
.\scripts\build-release.ps1
```

### Android (API 26+ / Target SDK 35)
Prerequisites: JDK 21 and Android SDK (`platforms;android-35`, `build-tools;35.0.0`).

```powershell
cd BrexSearch/android
.\gradlew.bat testDebugUnitTest assembleDebug assembleRelease
```

APKs output to `android/app/build/outputs/apk/debug/app-debug.apk` and `android/app/build/outputs/apk/release/app-release.apk`.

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
