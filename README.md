<div align="center">

<img src="assets/icons/Search_256.png" width="84" height="84" alt="BrexSearch Icon" />

# BrexSearch

**Fast, spatial Windows & Android browser powered by Rust, Chromium / WebView2, React, and Jetpack Compose.**

<p>
  <a href="https://github.com/BrextherFx/brexsearch/releases/tag/v1.0.42"><img src="https://img.shields.io/badge/Release-v1.0.42-6366f1?style=flat-square&logo=github" alt="Release v1.0.42" /></a>
  <a href="https://github.com/BrextherFx/brexsearch/releases/tag/v1.0.42"><img src="https://img.shields.io/badge/Windows_Lite-4.03_MB_Setup-22c55e?style=flat-square&logo=windows11&logoColor=white" alt="Windows Lite 4.03 MB" /></a>
  <a href="https://github.com/BrextherFx/brexsearch/releases/tag/v1.0.42"><img src="https://img.shields.io/badge/Windows_Chromium-127.99_MB_Setup-3b82f6?style=flat-square" alt="Windows CEF 127.99 MB" /></a>
  <a href="https://github.com/BrextherFx/brexsearch/releases/tag/v1.0.42"><img src="https://img.shields.io/badge/Android_APK-1.87_MB-3ddc84?style=flat-square&logo=android&logoColor=white" alt="Android APK 1.87 MB" /></a>
  <img src="https://img.shields.io/badge/Stack-Rust_%2B_React_%2B_Compose-18181b?style=flat-square" alt="Rust + React + Jetpack Compose" />
</p>

<p>
  <a href="#download">Download</a> ·
  <a href="#visual-tour">Visual Tour</a> ·
  <a href="#features">Features</a> ·
  <a href="#size--performance-engineering">Size Optimization</a> ·
  <a href="#whats-new-in-v1042">What's New</a> ·
  <a href="#build-from-source">Build from Source</a>
</p>

<!-- Adaptive Hero Screenshot: automatically swaps between Dark and Light GitHub themes -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/hero-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/hero-light.png">
  <img alt="BrexSearch Orbital Home & Inline Autotype" src="docs/screenshots/hero-dark.png" width="100%">
</picture>

<sub><i>Orbital home canvas with live inline Tab-autotype (adapts automatically between Dark <b>Eclipse Noir</b> and Light <b>Zenith Ivory</b> to match your GitHub theme).</i></sub>

</div>

---

## Download

All verified installers, portable archives, Android APK builds, and SHA-256 checksums are published on the [**BrexSearch v1.0.42 Release**](https://github.com/BrextherFx/brexsearch/releases/tag/v1.0.42) page.

| Edition | Platform & Engine | Installer / APK | Portable ZIP | Best For |
| :--- | :--- | :--- | :--- | :--- |
| **BrexSearch Lite** | Windows 10/11 x64 · System Edge WebView2 | `BrexSearchLiteSetup-1.0.42-win-x64.exe` (**4.03 MB**) | `BrexSearchLite-1.0.42-win-x64-portable.zip` (**2.44 MB**) | Ultra-fast lightweight desktop install (`5.22 MB` exe) |
| **BrexSearch Standalone** | Windows 10/11 x64 · Bundled Chromium 158 (CEF) | `BrexSearchSetup-1.0.42-win-x64.exe` (**127.99 MB**) | `BrexSearch-1.0.42-win-x64-portable.zip` (**175.81 MB**) | Isolated, sandboxed Chromium with zero runtime dependencies |
| **BrexSearch Android** | Android 8.0+ (API 26–35) · Compose + WebView | `BrexSearch-Android-1.0.42.apk` (**1.87 MB**) | — | Mobile browsing, Ad Shield & in-app GitHub auto-updates |

---

## Visual Tour

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/split-view.png" alt="BrexSearch Split View & Sidebar Favorites" width="100%" /><br />
      <strong>Spatial Workspaces & Multi-Pane Split View</strong><br />
      <sub>Resizable side-by-side panes, combined Split Pills, 4-column Favorites & live autotype.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/member-id.png" alt="BrexSearch Setup Guide & 3D Editorial Member ID Card" width="100%" /><br />
      <strong>4-Step Setup & 3D Editorial Member ID Card</strong><br />
      <sub>Flippable passport card with live tilt glare, Obsidian/Cobalt/Editorial finishes & PNG share.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/color-dial.png" alt="OKLab Space Color & Theme Dial" width="100%" /><br />
      <strong>Perceptual OKLab 0–11 Rotary Color Dial</strong><br />
      <sub>Right-anchored frosted tint dial, 8 paired swatches, Auto/Dark/Light look & glass controls.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/decks-studio.png" alt="BrexSearch Decks Studio" width="100%" /><br />
      <strong>Decks Studio & Encrypted AI Sidecar</strong><br />
      <sub>Synthesize active workspace tabs into editable slide decks alongside local or cloud AI.</sub>
    </td>
  </tr>
</table>

---

## Features

| Capability | Windows (`BrexSearch` & `BrexSearch Lite`) | Android (`com.brexther.brexsearch`) |
| :--- | :--- | :--- |
| **Workspaces & Split View** | OKLab-tinted Spaces, 4-col Favorites grid (hover `×` remove + unload without unpinning), `Read Later`, 2–4 pane resizable Split View | Bottom 48dp gesture pill (tap Omnibox, swipe L/R tabs, swipe up Tab Sheet, long-press actions) + tablet 6-col Favorites grid |
| **Privacy Shield & Blocker** | Request/tracker blocking, click-tracker URL stripping (`fbclid`, `gclid`, `ttclid`), HTTPS-First upgrades, per-site whitelists | Native `shouldInterceptRequest` ad/tracker/cryptominer filter (`Off` / `Standard` / `Strict`), CSS cosmetic hiding & YouTube pre-roll skip |
| **Appearance & Wallpapers** | Generative **Orbital Wallpapers** (`Eclipse Noir`, `Zenith Ivory`, `Terracotta Orbit`, `Lunar Slate`), Dusk darkening & frosted glass | Shared Orbital Canvas wallpapers, adaptive Dark/Light system bars & centered tablet/landscape layout (`640dp` max width) |
| **Member ID & Setup** | 4-step first-run onboarding + interactive 3D tilt/flip Editorial Member ID with clipboard PNG copy & `1080×1600` download | Matching 4-step Setup Guide + AGSL `RuntimeShader` 3D tilt/flip Member ID with native Android `FileProvider` PNG sharing |
| **AI, Vault & Utilities** | Offline page summarizer + Windows DPAPI-encrypted keys (Gemini, OpenAI, Anthropic, OpenRouter, Ollama), SQLite vault, Decks Studio | Offline summarizer + Android Keystore `EncryptedSharedPreferences`, optional Biometric lock, 9-module Management Hub & in-app updater |

---

## Size & Performance Engineering

Introduced in `v1.0.42`, BrexSearch pairs a lightweight **Windows Lite** WebView2 target with aggressive dead-code removal, Rust LTO symbol stripping, single-locale CEF staging, React code-splitting, and Android R8 shrinking:

| Artifact / Metric | Baseline (`v1.0.41`) | Optimized (`v1.0.42`) | Change |
| :--- | ---: | ---: | ---: |
| **Windows Lite Executable (`BrexSearchLite.exe`)** | 429.44 MB unpacked | **5.22 MB** (`5,468,672` B) | **-98.8%** |
| **Windows Lite Portable ZIP / Installer** | 189.78 MB / 171.06 MB | **2.44 MB** / **4.03 MB** | **-98.7%** / **-97.6%** |
| **Windows CEF Setup (`en-US.pak` + `lzma2/ultra64`)** | 171.06 MB (`179,372,140` B) | **127.99 MB** (`134,203,347` B) | **-25.2%** |
| **Native Backend Core (`BrexSearch.dll`)** | 11.16 MB (`11,706,880` B) | **5.80 MB** (`6,079,488` B) | **-48.0%** |
| **CEF Locales Staged** | 50.53 MB (220 `.pak` files) | **0.58 MB** (1 `en-US.pak`) | **-98.8%** |
| **Frontend Initial Bundle (`app.js`)** | 441.86 KB (124.39 KB gzip) | **307.08 KB** (94.17 KB gzip) | **-30.5%** |
| **Android Release APK** | 2.11 MB (`2,208,146` B) | **1.87 MB** (`1,962,218` B) | **-11.1%** |

---

## What's New in v1.0.42

- **New Windows Lite Edition (`crates/brex_app/src/lite_main.rs`, `webview_lite.rs`):** Dual-engine `cef-engine` / `lite-webview2` Cargo architecture backed by Windows' built-in Edge WebView2 Runtime — producing a **5.22 MB** standalone binary, **2.44 MB** portable ZIP, and **4.03 MB** installer with zero external `.dll`/`.pak` runtime payload.
- **Standalone CEF Size Reduction (`Cargo.toml`, `build.rs`, `BrexSearchSetup.iss`):** Enabled `opt-level = "z"`, `lto = "fat"`, `codegen-units = 1`, `panic = "abort"`, and `strip = "symbols"`, staged only `en-US.pak` by default (`BREX_CEF_LOCALES`), switched Inno Setup to `lzma2/ultra64`, and removed 4 dead crates (`brex_extensions`, `brex_profiles`, `brex_security`, `brex_sync`) plus 3 unreferenced image assets.
- **Modular Bridge Refactor (`crates/brex_app/src/bridge/`):** Split the 6,363-line `bridge/mod.rs` monolith into 8 single-responsibility submodules (`mod.rs`, `types.rs`, `messages.rs`, `commands.rs`, `tabs.rs`, `scripts.rs`, `agent.rs`, `tests.rs`).
- **Frontend Code-Splitting & Responsive Polish (`vite.config.ts`, `App.tsx`, `StageSurface.tsx`, `shell.css`, `modals.css`):** Lazy-loaded secondary modals and internal pages via `React.lazy()` + `<Suspense>`, stripped console/debugger calls in production, and added mobile/tablet drawer layouts plus `@media (pointer: coarse)` hit targets.
- **Android APK Shrinking & Tablet Polish (`build.gradle.kts`, `proguard-rules.pro`, `HomeScreen.kt`, `MainActivity.kt`):** Added `resourceConfigurations += listOf("en")` and R8 `-repackageclasses` + log stripping (`resources.arsc` cut to `107,336` bytes), centered wide layouts (`BoxWithConstraints` 6-column Favorites on tablets), and bumped bottom bar touch targets to `48dp`.

<details>
<summary><strong>Previous Releases: v1.0.41, v1.0.40 & v1.0.39 Changelogs</strong></summary>

### v1.0.41 — Favorites Management, Gesture Mobile UI & Android Updater
- **Windows Favorites Removal & Unloading:** Added hover `×` remove buttons on `.pin-square` tiles, Favorite-aware context menu actions, and `unload_pinned_tab` so closing an active Favorite destroys its live Chromium webview and returns it to sleep without unpinning.
- **Search-Browser-Style Mobile Pill & Vertical Tab Sheet (`MainActivity.kt`, `OverlaysAndSheets.kt`):** Single floating gesture bar (tap Omnibox, swipe L/R across tabs, swipe up Tab Sheet, long-press Quick Actions), scrollable Space chips, swipe-to-dismiss rows, and WebView lifecycle leak fixes.
- **Android GitHub Auto-Updater (`AppUpdateManager.kt`):** Checks `BrextherFx/brexsearch/releases/latest`, verifies SHA-256 against `CHECKSUMS.txt`, and installs signed APKs via `FileProvider`.

### v1.0.40 — shadcn/Aceternity UI, Editorial Member ID & Split View Stability
- **UI Polish:** Zinc neutral surfaces, moving-border search composer beams, specular headers, and redesigned Editorial Poster 3D Member ID cards on both Windows and Android with `1080×1600` PNG sharing.
- **Split View Stability (`brex_chromium`):** Implemented `BrexLifeSpanHandler::do_close` for embedded Alloy views so closing a split pane or live tab destroys only its child HWND cleanly, plus smooth proportional flex divider resizing (`setPointerCapture`).

### v1.0.39 — Native Android Launch & Contrast Fixes
- Shipped the 9-module Jetpack Compose Management Hub (`ShieldEngine`, Keystore `VaultStorage`, Userscripts, Passwords, Downloads, Backup), Edge-to-Edge system bar synchronization, and R8 Tink rules.

</details>

---

## Build from Source

### Windows 10/11 x64 — Lite Edition (WebView2, ~4 MB)
Prerequisites: Rust (`rustc`), MSVC Build Tools / Windows SDK (`rc.exe`), Node.js & npm, and Inno Setup 6 (`ISCC.exe` for installer packaging).

```powershell
cd BrexSearch
.\scripts\build-lite.ps1
```

### Windows 10/11 x64 — Standalone Chromium (CEF 158)
```powershell
cd BrexSearch
.\scripts\fetch-cef.ps1
.\scripts\build-release.ps1
```

### Android (API 26+ / Target SDK 35)
Prerequisites: JDK 21 and Android SDK (`platforms;android-35`, `build-tools;35.0.0`).

```powershell
cd BrexSearch\android
.\gradlew.bat testDebugUnitTest assembleDebug assembleRelease --no-daemon
```

APKs output to `android\app\build\outputs\apk\debug\app-debug.apk` and `android\app\build\outputs\apk\release\app-release.apk`.

---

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
