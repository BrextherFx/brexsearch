# BrexSearch v1.0.41

**BrexSearch v1.0.41** ships **BrexSearch** for **Windows Desktop** (standalone **Chromium 158 / CEF** + **Rust** + **React/TypeScript**) and **Android** (native **Kotlin** + **Jetpack Compose** + **Material 3**).

On Windows, instead of depending on Microsoft Edge WebView2, BrexSearch bundles its own multi-process, hardware-accelerated Chromium runtime (`158.0.6+g23f1736+chromium-158.0.8127.89`). On Android (`android/`), BrexSearch delivers a frosted orbital browser powered by Chromium WebView, hardware-backed Android Keystore encryption, real-time ad/tracker blocking, a full Software & Browser Management Hub, a 4-step Setup Guide, an in-app GitHub Releases updater, and an interactive 3D Editorial Poster Member ID Card with pixel-identical PNG sharing.

## Highlights

- **Cross-Platform Desktop + Native Android (`BrexSearch.exe` + `BrexSearch-Android`):** Shared design language across Windows Chromium (`crates/` + `frontend/`) and Android Compose (`android/`).
- **Standalone Chromium Engine on Windows (`crates/brex_chromium`):** Uses CEF `bootstrap.exe` (`BrexSearch.exe`) + `BrexSearch.dll` (`RunWinMain`) with Chromium's Windows sandbox enabled across browser, GPU, utility, and renderer processes.
- **BrexSearch Shield & Ad Blocker (Windows & Android):** Network-level ad, analytics, social pixel, cryptominer, cookie-nag, and YouTube ad telemetry interception, cosmetic CSS hiding, Click-Tracker URL stripping (`fbclid`, `gclid`, `ttclid`), HTTPS-First upgrades, per-site whitelists, custom domain blocklists, and live interception logs.
- **Arc-Inspired Setup Guide & Editorial Poster Member ID Card (`WelcomeModal`, `SetupGuideOverlay`, `BrexMemberIdCard`):** 4-step first-run onboarding configuring look (`Eclipse Noir`, `Zenith Ivory`, `Terracotta Orbit`, `Lunar Slate`, `Horizon Blue`), workspace navigation, Shield & AI, followed by minting a personal 3D editorial poster Member ID card (`First Name`, `Age`, `Role`, `Editorial` / `Obsidian` / `Cobalt` finishes, geometric orbital illustration, tilted `EARLY '26` circular stamp, hatched passport ticket pill, front/back flip, and pixel-identical `1080×1600` PNG card share/download across Windows and Android).
- **Generative Orbital Home Wallpapers (`OrbitalWallpaper`):** Crisp procedural orbital stipple-ring artworks (`Eclipse Noir`, `Zenith Ivory`, `Terracotta Orbit`, `Lunar Slate`) paired with adaptive contrast and live theme switching.
- **OKLab Workspaces & Software Management:** Perceptual OKLab `0–11` rotary Space contrast & color dial, 8 paired swatches + custom colors, Auto/Dark/Light mode, interactive Split Views with draggable dividers, 4-column Favorites grid + `Read Later` / custom folders, Userscripts & Content Extensions engine, Site Permissions & Cache/Storage Cleaner, Biometric/Keystore Password Vault, Downloads & History managers, Offline + Cloud AI Assistant, and JSON workspace backup.

## What's New & Fixed in v1.0.41

### Windows Desktop Favorites Management & Active Tab Closing (`v1.0.41`)
- **One-Click Favorite Removal & Context Menu (`Sidebar.tsx`, `shell.css`, `TabContextMenu.tsx`):** Every `.pin-square` Favorite tile now supports hover **`×` Remove Favorite** (`close_tab`), right-click context menu actions (`Close Tab (Keep Favorite)`, `Unpin to Open Tabs`, `Remove Favorite`), drag-to-unpin back to open tabs, and middle-click actions.
- **Close Active Favorite Tab Without Unpinning (`bridge/mod.rs`, `TopBar.tsx`, `TabContextMenu.tsx`):** Added `unload_pinned_tab` (wired to TopBar **`Close Tab`**, `TabContextMenu`, `Ctrl+W` / `file.closeTab`, middle-click on active Favorite, and `close_split_pane`) so closing an active Favorite destroys its live Chromium webview, frees memory, restores `pin_home_url`, puts the Favorite back to sleep with a subtle live-session indicator dot when active, and cleanly switches focus to an open tab or fresh Home tab while keeping the Favorite pinned in the grid.

### Android Mobile UI Overhaul Inspired by Search Browser + Bug Fixes (`v1.0.41`)
- **Search-Browser-Style Floating Gesture Pill (`MainActivity.kt`):** Replaced the bulky 2-row bottom toolbar with a sleek edge-to-edge single-row floating glass pill (~46dp): **tap** opens the focused Omnibox, **swipe left/right** walks smoothly across tabs in the active Space with haptic feedback, **swipe up** opens the vertical Tab Sheet, and **long-press** (or the compact actions button) opens the 12-tile **Quick Actions Sheet** (`PillQuickActionsSheet`), reclaiming viewport space for websites while keeping high contrast in Dark & Light themes.
- **Search-Browser-Style Vertical Tab Sheet (`OverlaysAndSheets.kt`):** Added a scrollable Space bar, **Pinned Favorites monogram strip** at the top of the sheet, and **swipe-left-to-close** (`SwipeToDismissBox`) on tab rows alongside tap controls.
- **Core Android Runtime & Layout Fixes:** Fixed `LiveWebViewport` (`key(paneKey)` + `onRelease` detach) so switching live WebView tabs renders reliably; added `WebViewHostManager.destroyTab` / `destroyPane` to prevent leaked WebViews and background audio after closing/sleeping tabs; fixed stale `splitRatio` capture on Split View divider dragging using `rememberUpdatedState` + measured container height; fixed Omnibox slash-chip clipping with `LazyRow`, Space Color Studio scroll + `navigationBarsPadding`, Sheet `containerColor`/`contentColor` contrast, and Management Hub `imePadding`.

### Android In-App Software Update System (`v1.0.41`)
- **GitHub Releases Auto-Updater (`AppUpdateManager.kt`, `BrowserViewModel.kt`, `ManagementHubScreen.kt`, `OverlaysAndSheets.kt`):** Queries `BrextherFx/brexsearch/releases/latest` (quietly on launch or manually via Settings -> **Software Updates**, `/update` slash command, or the Home screen Update Available banner), streams the matching `BrexSearch-Android-*.apk` with live progress, verifies SHA-256 against `CHECKSUMS.txt`, and launches Android's `FileProvider` APK package installer with `REQUEST_INSTALL_PACKAGES` permission handling.

## Previous Releases (v1.0.40)

### shadcn/ui + Aceternity UI Design Upgrade (Windows & Android)
- **shadcn/ui Zinc Neutral Hierarchy (`tokens.css`, `shell.css`, `modals.css`, `BrexTheme.kt`, `SetupGuideModal.kt`):** Refined dark (`#09090B` / `#111114` / `#18181B` / `#27272A`) and light (`#FAFAFA` / `#FFFFFF` / `#F4F4F5` / `#E4E4E7`) monochrome palettes, crisp 1px hairlines, tactile elevated buttons with focus rings, inset inputs, segmented pill switchers, and `Ctrl L` command-trigger keycap badges.
- **Aceternity UI Moving-Border Beams, Specular Headers & Floating Dock (`HomeScreen.tsx`, `HomeScreen.kt`, `MainActivity.kt`, `modals.css`):** Added animated sweeping gradient border beams around the Home search composer on both Windows and Android, subtle top specular light beams on modals, command palettes, and the Android Floating Dock navigation bar, and dot-grid atmospheric framing on the Setup Wizard.

### Editorial Poster Member ID Card & Matching PNG Share (Windows & Android)
- **New Editorial Poster Design (`BrexMemberIdCard.tsx`, `member-id.css`, `BrexMemberIdCard.kt`):** Rebuilt the interactive 3D tiltable & flippable Member ID Card on both Windows and Android with warm matte cream stock (`#FFFBE8`) and vermilion ink (`#DF3B24`) (plus `Obsidian` and `Cobalt` finishes), geometric peach-coral orbital artwork, oversized grotesque display name, monospace role & age subtitle, tilted double-ring dashed `EARLY '26` rubber stamp, 3-part hatched `[CODE | //// | DATE]` passport ticket pill, `OPEN SOURCE` serif mark, and a matching passport back face with `@handle`, hatched security ribbon, capability specs, and barcode.
- **Pixel-Identical `1080×1600` PNG Share & Download:** Both Windows (`Share Card` clipboard PNG copy + `PNG` download via `renderEditorialIdCardPng`) and Android (`Share Card` via `FileProvider` + `Intent.ACTION_SEND` in `shareMemberCardBitmap`) export the exact same editorial poster design as the live interactive card.

### Windows Desktop Split View Critical Fixes (`v1.0.40`)
- **Fixed Full-Browser Shutdown on Split Pane / Live Tab Close (`brex_chromium/src/client.rs`, `host.rs`, `brex_app/src/cef_host.rs`, `brex_ipc/src/lib.rs`):** Implemented `BrexLifeSpanHandler::do_close` returning `1` for embedded Alloy child views (`Tab`, `Peek`, `SidePanel`, `Shell`), hiding the child HWND immediately and destroying only the verified child HWND on the Win32 UI thread (`EngineEvent::DestroyChildWindow`) so CEF never posts `WM_CLOSE` to `hwnd_main`. Standalone DevTools popups (`Popup`) continue to close normally, and `close_all()` drains pending child destruction cleanly on app exit.
- **Fixed Split Screen Divider Snapping (15%/85%) & Native Pane Desync (`StageSurface.tsx`, `shell.css`, `useLayoutGeometrySync.ts`, `bridge/mod.rs`):** Removed the zero-rect `display: contents` wrapper, switched split panes to proportional flex (`flex: ${sizePct} 1 0%`) with Pointer Events + `setPointerCapture` and double-click 50/50 reset, observed `[data-split-pane]` resizes and `brex:layout-dirty` events in `useLayoutGeometrySync`, fixed `close_tab` to focus the surviving split sibling, clear stale `pane_rects` on split dissolve, and rebalance `sp.sizes` on 3/4-pane splits.
- **Win32 Non-Activating Resize & Click-to-Focus (`host.rs`, `client.rs`, `cef_host.rs`):** Switched child pane visibility from `SW_SHOW` to `SW_SHOWNA`, used `SWP_NOACTIVATE | SWP_NOZORDER` on already-visible pane resizes with shell/rect caching so pointer capture never drops during drag, and wired `BrexFocusHandler::on_got_focus` (`EngineEvent::TabFocused`) so clicking inside either live split webpage switches active split focus and URL context.

## Previous Highlights (v1.0.39)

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
