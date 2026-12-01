# REA Reconnaissance Report: `Search.dmg` (`Search.app`)

**Phase:** 1 — Project Reconnaissance (Static Analysis Only)  
**Target Artifact:** `Search.dmg` (`c:\Users\thril\Desktop\Search\Search.dmg`)  
**Product:** **Search** (`com.officecommun.search`) — Version `1.0.22` (Build `202611271243`, dated 27 November 2026)  
**Developer / Publisher:** `DRICE DAMIEN ROLAND` (`TeamIdentifier: 7BYKA895MC`), Copyright `© Office Commun · Search`  
**Analysis Host:** Windows x64 (static analysis via REA MCP + 7-Zip + `llvm-objdump` + Python Mach-O / Swift / Objective-C / BOM inspection; **no target code executed**)

---

## 1. Executive Summary

`Search.dmg` ships **Search.app**, a lightweight (~15.58 MB uncompressed, ~8.14 MB `.dmg`), native **macOS ARM64** web browser written in **Swift** (with Objective-C/AppKit bridging) using **SwiftUI**, **AppKit**, and Apple **WebKit** (`WKWebView` / `WKWebExtension*`).

Contrary to a minimal wrapper, static analysis of its Mach-O binary (`14,633,328` bytes, `1,095` Swift reflection types, `235` Objective-C classes, `4,007` C-strings, and `2,333` decoded Swift inline small strings) reveals a feature-rich desktop browser heavily inspired by Arc, Zen, and Safari—combining:
- **Vertical & horizontal tab layouts** (`top`, `left`, `right`, `icons`-only), **Spaces**, **Profiles**, **Tab Groups**, **Split View** (up to 4 panes), **Pinned Tabs & Nested Pin Folders**, and **Live RSS/Atom Pin Folders**
- **Floating / Command-Bar Omnibox**, **Global System-Wide Launcher**, **Site Search Keywords**, and **OpenSearch** discovery
- **Chrome MV3 / Safari Web Extension Support** (`WKWebExtensionController` + an extensive custom JS compatibility shim, Chrome Web Store `.crx` installer, Native Messaging `HostPipe`, and Safari App Extension importer)
- **Built-in AI Page Assistant** (local `Qwen3-1.7B` GGUF subprocess engine + Anthropic, OpenAI, Gemini, OpenRouter, Ollama, LM Studio) and a **Local Coding-Agent Control Protocol** (`agent.sock`) for Claude Code / Codex
- **Privacy & Page Customization**: `Shield` ad/tracker/YouTube-ad blocker, `Dusk` per-site dark mode, `Curtain` element zapper/mover, per-site CSS (`SiteStyles`), Reader Mode (including Markdown rendering), On-device Translation, Page Capture (`area`/`element`/`page`), Picture-in-Picture / Floating Video (`Float`), and Google Meet Document PiP shim
- **Multi-Browser Migration & Sync**: Importers for Chrome/Chromium/Arc/Brave/Edge/Dia/Ardia/Helium/Opera/Vivaldi/Comet/Firefox/Zen/Orion/Safari, plus CloudKit E2E sync (`iCloud.com.officecommun.search`) and shared-folder Mac sync

---

## 2. DMG & Application Bundle Structure

### 2.1 Container Inspection (`Search.dmg`)
- **Format:** UDIF disk image (`koly` trailer, `Zero2 ZLIB CRC`, partition `4.hfs` Apple HFS+, `19,505,152` bytes)
- **Size:** `8,139,787` bytes (`7,949` KiB)
- **SHA-256:** `72a609c07bbb126b301e07f5106131d20622e4294aaa916c0a7c0ba91f9397f3`
- **REA Evidence:** `ev_1e39e65c957ea579b23bab390394addfc2cb725c543ce6c230312e35f54566cf` (substep `ev_7b5e8d898fde9008a347320883a8bbee49e4808eb8aecaea518cd5dfe89aa0de`, manifest `agm_b37b71f9f705fd085420f27ac740885d829338565c3e7110338630cea1099e70`)
- **DMG Top-Level Contents (observed via `7z l`):**
  - `Search/.background.tiff` (`47,740` bytes)
  - `Search/.DS_Store` (`16,388` bytes)
  - `Search/.VolumeIcon.icns` (`151,794` bytes)
  - `Search/Applications` (symlink, `13` bytes)
  - `Search/Search.app/` (application bundle)

> **REA Host Limitation:** Native macOS DMG mounting in REA requires macOS (`DMG root hash is observed; child inventory requires a native macOS adapter.`). Extraction for static inspection was performed cleanly via 7-Zip `26.05` into a scratch workspace.

### 2.2 Application Bundle Inventory (`Search.app`)
- **REA Bundle Evidence:**
  - `inspect_desktop_application`: `ev_7638a5b1dae08d142202855ab1539ff1dd272256c60e94873c4ddb4f88e91aff` (directory snapshot SHA-256 `9d99ef75a8f5833392f918a36df6a6439417ce93a4b4d67a40541d8c8fc3ff1c`)
  - `inspect_artifact`: `ev_9b6bfbea631f5916ffabe0164eadc2775ad2d0d84abffc4b196dd01c012bef8f` (substep `ev_e2f30c88e723caa72474a6adba9a8d1b583b164e53b008082e3508deae56155c`)
  - `trace_dylib_resolution`: `ev_78f0bc05ef237f93c8977aac0a3e7a67cd6c004f6b44d8895021453cd344c8a0`

| Bundle Relative Path | Size (Bytes) | SHA-256 | Role |
|---|---:|---|---|
| `Contents/Info.plist` | 6,606 | `38157d3c2c92246e9d3237c5f7743a66109939219e63eb1dd402825443baf761` | Bundle metadata, URL schemes (`http`, `https`, `mailto`), document types, privacy usage descriptions |
| `Contents/embedded.provisionprofile` | 13,655 | `2aeb2e6607a1742a1b4cd3651e15ac326599ab29809a01c636e974dd20a77e7a` | Developer ID Direct profile (`7BYKA895MC`, iCloud, APNs, Passkeys, Keychain groups) |
| `Contents/MacOS/Search` | 14,633,328 | `788958a82aad472dad885f3eb03580353cb2116c1d059ff0d7969838a1176684` | Single-architecture **ARM64** Mach-O executable (`minos 14.0`, `sdk 27.2`, Xcode 27.2, Swift 6.2) |
| `Contents/Resources/AppIcon.icns` | 151,794 | `a3abca667d5b74d17f1d96292b19896f3fea9e79b65e1b886bf4312021273ecb` | Multi-resolution app icon (`ic04`..`ic14`, `1024x1024` PNG verified) |
| `Contents/Resources/Assets.car` | 764,824 | `111f820d2cd0f244b070d6bb36240cde160b7ca17efc95371d6e88b15ffac080` | Compiled CoreUI asset catalog (`AppIcon` + `AppIcon_Assets/Color-1..5`, `mark`, `system-dark`) |
| `Contents/Resources/Search.sdef` | 3,311 | `17e6bda979b2929c492707352c3d6e6c509f32e81866c0e7639dd6c6a2a569a7` | AppleScript dictionary (`Search Suite`, read-only windows, tabs, spaces, profiles) |
| `Contents/_CodeSignature/CodeResources` | 3,047 | `4e377470fa1a48ceb280ca3d6cdc0efd46e93ec721f26a47ec45faea5331ee0d` | Apple code signature resource seal |

*(Note: No `.nib`, `.storyboardc`, `.lproj`, `.html`, `.js`, `.css`, or bundled `.framework`/`.dylib` files exist in `Search.app`. All UI is programmatic SwiftUI/AppKit using SF Symbols, and all injected JS/CSS is embedded in the Mach-O binary.)*

---

## 3. Binary & Code Signature Metadata

### 3.1 Mach-O Build Facts (`Contents/MacOS/Search`)
- **Architecture:** `arm64` only (Apple Silicon native; note `AIEngine.swift` explicitly checks `sysctl.proc_translated` and shows `"Needs the Apple Silicon version of Search — this copy runs translated"`, while `WhatsNew` v1.0.x notes Intel Macs had a separate build).
- **Platform / SDK:** `platform macos`, `sdk 27.2`, `minos 14.0`, toolchain `Xcode 27.2.app/.../swift-6.2/macosx`.
- **Sections:** `__TEXT` (`__text` ~10.1 MB, `__cstring` ~918 KB, `__swift5_typeref` ~1.28 MB, `__const` ~274 KB, `__swift5_fieldmd` ~76 KB, `__oslogstring` ~3.4 KB), `__DATA_CONST` (`__objc_classlist` 235 classes, `__objc_const`, `__got`), `__DATA` (`__data`, `__bss`).
- **Undefined External Symbols:** `3,480` total (`832` C/ObjC symbols + Swift stdlib/SwiftUI/Foundation/CloudKit/CryptoKit/AuthenticationServices/Translation/Network symbols).
- **Defined Exported Symbols:** `14` (notably `SearchPluginAPI.SearchDevToolsAPI` with `version` and `infoKey`).

### 3.2 Embedded Code Signature Entitlements
Observed directly in `LC_CODE_SIGNATURE` XML entitlement blob (`0xfade7171`):
- `com.apple.security.device.camera` (`true`)
- `com.apple.security.device.audio-input` (`true`)
- `com.apple.security.personal-information.location` (`true`)
- `com.apple.security.personal-information.addressbook` (`true`)
- `com.apple.application-identifier`: `7BYKA895MC.com.officecommun.search`
- `com.apple.developer.team-identifier`: `7BYKA895MC`
- `com.apple.developer.web-browser.public-key-credential` (`true` — required by Apple for browser passkey autofill / `ASAuthorizationWebBrowserPublicKeyCredentialManager`)
- `com.apple.developer.icloud-container-identifiers`: `["iCloud.com.officecommun.search"]`
- `com.apple.developer.icloud-services`: `["CloudKit"]`
- `com.apple.developer.icloud-container-environment`: `Production`
- `com.apple.developer.aps-environment`: `production`
- **Notably absent:** `com.apple.security.app-sandbox` is **not** set on the main app (allowing direct filesystem access for browser importers, Unix sockets `agent.sock`/`bench.sock`, Native Messaging `HostPipe`, `posix_spawn` for the AI engine, and self-updating). By contrast, `AIEngine.swift` references `com.apple.security.app-sandbox` on the downloaded `search-ai-engine` helper (`com.officecommun.search.ai-engine`).

---

## 4. Analysis Methodology & Evidence Discipline

| Source Artifact / Tool | Evidence Type | What Was Verified |
|---|---|---|
| REA `open_binary`, `inspect_artifact`, `inspect_desktop_application`, `trace_dylib_resolution` | Observed (shipped-artifact) | Container digests, bundle layout, Mach-O architecture, dynamic library dependencies |
| `Info.plist`, `Search.sdef`, `CodeResources`, `embedded.provisionprofile` | Observed (shipped-artifact) | Bundle metadata, URL/document handlers, privacy descriptions, AppleScript API, signing & entitlements |
| `llvm-objdump.exe` + Python Mach-O parser | Observed (shipped-artifact) | All 43 dylibs, 1,095 Swift types & field lists, 235 ObjC classes, 3,480 imported symbols |
| Mach-O `__cstring`, `__oslogstring`, `__TEXT,__const`, & ARM64 inline small-string decoding | Observed (shipped-artifact) | 4,007 C-strings (including complete embedded JS/CSS scripts, SQL queries, release notes, settings labels), 54 oslog strings, 2,333 clean Swift small strings (`<=15` bytes) |
| `AppIcon.icns` & `Assets.car` BOM inspection | Observed (shipped-artifact) | Extracted `1024x1024` app icon PNG and confirmed Asset Catalog only contains `AppIcon` assets |
| Runtime execution / macOS UI inspection | **Not available (Windows host)** | Live pixel measurements, exact `UserDefaults` plist schema on disk, runtime CloudKit zone layout, and companion downloadable binaries (`search-ai-engine`, DevTools packages, `search-mcp`) |

---

## 5. Companion Analysis Documents

- [FEATURE_INVENTORY.md](./FEATURE_INVENTORY.md) — Complete verified feature catalog and Windows feasibility notes
- [UI_INVENTORY.md](./UI_INVENTORY.md) — Screen-by-screen UI components, settings tree, menus, dialogs, and visual styling
- [TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md) — Subsystem architecture, frameworks, storage, IPC, network endpoints, and Windows mapping
- [UNKNOWN_BEHAVIOURS.md](./UNKNOWN_BEHAVIOURS.md) — Explicit inventory of static unknowns, host limitations, and recommended dynamic checks
- [ARC_INSTALLER_REA.md](./ARC_INSTALLER_REA.md) — Complementary static PE/CLR/IL reverse engineering analysis of `ArcInstaller.exe` (`v1.20.0.0`) informing Windows UX, progress bars, GhostWhite/ContentDialog tokens, and per-user silent installation
