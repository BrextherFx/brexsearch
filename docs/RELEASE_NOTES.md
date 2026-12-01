# BrexSearch v1.0.29 Release Notes

**Release Date:** 2026-12-01  
**Target Platform:** Windows 10 & Windows 11 (x64)

## Overview
BrexSearch v1.0.29 fixes AI API key persistence & out-of-the-box AI Assistant availability (**BRX-019**), replaces native WebView2 `prompt()` alerts (`brex.internal says`) and stops Context Menu Z-order clipping behind live pages (**BRX-020**), separates Favorite Tiles (`3×2` grid) from Wide Pinned Rows (`Spotify`) with a one-click `Demo Sidebar` loader, and redesigns Space/Profile color & contrast tuning into a smooth right-side floating popover with a fluted `0–11` rotary dial (**BRX-021**).

## What's New in v1.0.29
- **Built-in AI Assistant & Fixed API Key Saving (`BRX-019`):**
  - Enabled `ai_enabled: true` by default and added topbar `#btn-ai-quick` + footer `#btn-ai-tog` toggles plus inline **Provider & API Key** controls directly inside the **Assistant** side panel.
  - Fixed `aiKeysConfigured` key casing (`AiProviderKind::camel_name()` matching `sets.aiProvider`), added save/clear DPAPI vault toasts & `"✓ Saved encrypted in DPAPI vault"` badge, fixed OpenAI-compatible `"max_tokens"`, skipped Gemini 2.5 `"thought": true` chunks, added UTF-8 safe SSE/JSON parsing, and added a fast 900ms loopback timeout falling back to `AiClient::local_offline_reply`.
- **Crisp In-App Prompt Modals & Unclipped Context Menu (`BRX-020`):**
  - Replaced all 6 Chromium `prompt()` dialogs (`brex.internal says ...`) with `openPromptModal` (including inline Tab Group color swatches).
  - Compacted `#context-menu` to `202px`, clamped left-sidebar context menus cleanly inside the sidebar boundary (`sidebarRight >= 218px`), and engaged stage preview compositing whenever menus or popovers overlap active WebView2 panes.
- **Right-Side Floating Color & Dial Popover + Demo Sidebar & Wide Pin Rows (`BRX-021`):**
  - Positioned `[● Personal ⌄]` picker (`#sp-popover.space-popover`) cleanly right beside the sidebar edge with floating 8-swatch capsule, fluted white `0–11` rotary knob + star marker + LCD readout, and 60 FPS `rAF` live CSS `--wash-a`/`--wash-op` preview.
  - Split Favorite Square Tiles (`.pin-grid`) from Wide Pinned Rows (`.pin-row-card`) with a `"Pin as Wide Row"` context menu toggle and added `load_demo_workspace` (`Demo Sidebar`) + light-mode `.deck-slide-canvas` text contrast fix.

## Distribution Artifacts & SHA-256 Checksums
See [CHECKSUMS.txt](file:///c:/Users/thril/Desktop/Search/BrexSearch/dist/CHECKSUMS.txt) for verified SHA-256 digests:
- `BrexSearch.exe` (`10,951,680` bytes) — `499634B80D5FACE980F8ECEEB881B029DC66449E9C1B0C19B8FE3E87E7ABDC5E`
- `BrexSearchSetup-1.0.29-win-x64.exe` (`5,297,941` bytes) — `2B270E95F72A3DCD677D013312683FFE6CD7734F427C38207B73858696827140`
- `BrexSearch-1.0.29-win-x64-portable.zip` (hash recorded in `dist/CHECKSUMS.txt`)

---

# BrexSearch v1.0.28 Release Notes

**Release Date:** 2026-12-01  
**Target Platform:** Windows 10 & Windows 11 (x64)

## Overview
BrexSearch v1.0.28 removes redundant navigation chrome from inside the narrow sidebar (`BRX-018`) and brings the complete **Dia Browser** workspace experience natively into BrexSearch: Profiles with contrast tuning all the way up to **11**, horizontal swipe switching, per-Profile Home Themes & isolated AI history, arbitrarily nestable Tab Groups, `Live Work` badges, `Organize Tabs`, Smart Link Rule suggestions, Better Meetings with countdown + 1:1 Splits & Split Presets, and **Decks Studio**.

## What's New in v1.0.28
- **Clean Sidebar & Top Page Toolbar (`BRX-018`):**
  - Removed `#sidebar-top` (`< > ↻ Fold`) and the clipped `#address-pill-wrap` from inside `#sidebar`.
  - `[● Profile ⌄]` + subtle Link Rules & Menu icons sit cleanly at the very top of the sidebar, while `[Fold] < > ↻` + full `.page-toolbar-pill` address bar live in `#topbar`.
- **Profiles (Spaces) Dial to 11, Per-Profile Home Themes, AI Isolation & Swipe:**
  - Extended `OkLabColor::resolve_adaptive_wash_level` and `Profiles & Theme Contrast` rotary dial to **0–11** (full vivid wash at 11).
  - Added per-Profile `Space::home_theme`, separate per-Profile AI chat history (`space_ai_messages`), horizontal trackpad/wheel swipe switching (`swipe_space`), and `"Move to <Profile>"` tab context menu + drag-and-drop.
- **Nestable Tab Groups, Arc Folders, Live Work & Organize Tabs:**
  - Added `TabGroup::parent_id` + cycle-protected `nest_group` drag-and-drop nesting (`Q2 Planning` › `Design Review`), Arc `StorableSidebar.json` folder + `custom_name` pin import, `Live Work` badges for PR/Issue/Doc/Figma/Linear tabs, and one-click `Organize Tabs` (`auto_organize_tabs`).
- **Smart Link Rule Suggestions:**
  - Moving a tab between Profiles surfaces an inline `"Always open <host> in <Profile>?"` rule bar (`accept_rule_suggestion` / `dismiss_rule_suggestion`).
- **Better Meetings, Split Presets & Decks Studio:**
  - Added `MeetingItem` scheduling with topbar countdown chip (`Team Sync · 10m`) and one-click Call + Agenda/Notes side-by-side Split launcher (`open_meeting_split`).
  - Added `SplitPreset` recurring layout saver (`save_split_preset` / `open_split_preset`) and multi-slide **Decks Studio** (`generate_deck` + Markdown export).

## Distribution Artifacts & SHA-256 Checksums
See [CHECKSUMS.txt](file:///c:/Users/thril/Desktop/Search/BrexSearch/dist/CHECKSUMS.txt) for verified SHA-256 digests of all three distribution files:
- `BrexSearch.exe` (`10,894,336` bytes) — `A4C6BC703C27122EE4B818FACD162DEB2CFF766373D46D8A344BF1208C60AD65`
- `BrexSearchSetup-1.0.28-win-x64.exe` (`5,284,210` bytes) — `183425DE342AE770C105C0B9D793078B397A0ADBD8B1680031C5F390B9890335`
- `BrexSearch-1.0.28-win-x64-portable.zip` (hash recorded in `dist/CHECKSUMS.txt`)

---

# BrexSearch v1.0.27 Release Notes

**Release Date:** 2026-12-01  
**Target Platform:** Windows 10 & Windows 11 (x64)

## Overview
BrexSearch v1.0.27 introduces Dia/Arc-inspired section-wise workspace organization: top-of-sidebar Space/Profile switcher, chunky rounded Pin cards, color-tinted Tab Group containers, an interactive 8-swatch + `0–10` Rotary Space Contrast Dial, and a visual **Link Rules (Air Traffic Control)** domain router.

## What's New in v1.0.27
- **Top Space Switcher, Rounded Pin Cards & Tinted Group Containers:**
  - Added `[● Space ⌄]` Space selector pill and Link Rules shortcut at the top of the sidebar (`#sidebar-space-bar`), collapsing cleanly to the active Space dot in `56px` `Icons only` mode.
  - Upgraded `.pin-square` 3-column tiles (`12px` radius, subtle top highlight & elevation) and wrapped Tab Groups inside color-tinted `.tab-group-card` containers (`Road Trip ⌄`) with a `"Add to New Group…"` tab context menu action.
  - Upgraded the `alwaysShowAddressBar` page toolbar with `[Fold] < > ↻` + floating AtRest URL capsule (`.page-toolbar-pill`).
- **Spaces & Theme Contrast Rotary Dial:**
  - Expanded `OFFICIAL_SPACE_SWATCHES` to 8 curated hues (`Stone`, `Mint`, `Blue`, `Indigo`, `Amber`, `Rose`, `Crimson`, `Ember`) and added continuous `0–10` OKLab wash contrast tuning (`Space::contrast_level`, `OkLabColor::resolve_adaptive_wash_level`).
  - Built the interactive **Spaces & Theme Contrast** modal featuring a floating 8-swatch pill bar and clickable/draggable `0–10` radial rotary knob with LCD readout.
- **Link Rules (Air Traffic Control) Modal & Match Modes:**
  - Added `LinkMatchMode` (`Contains`, `Equals`, `StartsWith`, `EndsWith`) on `SpaceRoute` + `save_link_rules` IPC handler.
  - Added the interactive **Link Rules** modal (`Domain` matcher + target `Open in Space` dropdown + `+ Add Rule` / `Cancel` / `Save`) reachable from the sidebar header, Main Menu, Space Customizer, and Settings › Spaces & Pins.

## Distribution Artifacts & SHA-256 Checksums
See [CHECKSUMS.txt](file:///c:/Users/thril/Desktop/Search/BrexSearch/dist/CHECKSUMS.txt) for verified SHA-256 digests:
- `BrexSearch.exe` (`10,692,608` bytes) — `730AAD12E037158FE434C3E8BC82C7E7B194CCFE4023B291447C3EAE041C6AA5`
- `BrexSearchSetup-1.0.27-win-x64.exe` (`5,249,659` bytes) — `AD9C7774D0BDE608027A066BA8916EFC53C5017BE032F7E5953E357F8321AF5B`
- `BrexSearch-1.0.27-win-x64-portable.zip` (`4,147,839` bytes) — `56A07748BE6151CBB5C675E5A3FD4C5CD11B1381FDFE7C78D56C78B5D2A76A3B`

---

# BrexSearch v1.0.26 Release Notes

**Release Date:** 2026-12-01  
**Target Platform:** Windows 10 & Windows 11 (x64)

## Overview
BrexSearch v1.0.26 fixes oversized SVG icons inside Context Menus, unlocks flexible any-size native window resizing down to `280x200` while eliminating modal drag/resize crashes, and upgrades the New Tab Home Page with an expanded 22-theme visual Theme Drawer.

## What's New in v1.0.26
- **Context Menu & UI Icon Sizing Fix (BRX-017):**
  - Added explicit `15px` SVG constraints for `.ctx-item svg` plus `.new-tab-row svg`, `.btn svg`, `.tab-close svg`, and `.home-theme-corner svg` with single-line menu wrapping (`white-space: nowrap`).
- **Any-Size Window Resizing & Crash Elimination (BRX-017):**
  - Preserved invisible Windows 11 non-client resize borders (`SM_CXFRAME + SM_CXPADDEDBORDER`) inside `WM_NCCALCSIZE`, lowered minimum track size from `760x500` to `280x200`, and added `6px` inner border cursors + `WindowCmd::DragResize` in `app.js` / `bridge/mod.rs` so grabbing any border or corner works reliably.
  - Added responsive compact sidebar rules (`@media (max-width: 640px)`) and lowered `scheduleGeometrySync` minimum pane clamping to `24px` so narrow window sizes stay crisp.
  - Eliminated `RefCell` `BorrowMutError` crashes during modal Win32 move/resize loops by dropping `WebViewHost` borrows before `drag_move_window` / `drag_resize_window`, removing synchronous `push_chrome_state()` from `resize_chrome()`, guarding WebView2 COM event callbacks with `try_borrow_mut()`, and installing a persistent `crash.log` panic hook.
- **Upgraded Home Page UI & 22-Theme Visual Gallery:**
  - Upgraded `HomeNewTabView` with an editorial Space/greeting/time pill, glass search bar with `Ctrl+L` shortcut chip + submit action button, labeled `Recent` / `Favorites` tile groups, and an active theme swatch corner pill.
  - Added 8 new `HomeThemeKind` scenes & surfaces (`AlpineDawn`, `SakuraBloom`, `DeepOcean`, `CyberpunkGrid`, `VolcanicEmber`, `AuroraMesh`, `GoldenHour`, `PaperEditorial`) plus 4 new `GradientPresetKind` swatches (`Aurora`, `Sunset`, `Cyber`, `Crimson`), unified into a 3-column visual thumbnail gallery inside the `Home Theme` drawer (`renderThemesModal`).

## Distribution Artifacts & SHA-256 Checksums
See [CHECKSUMS.txt](file:///c:/Users/thril/Desktop/Search/BrexSearch/dist/CHECKSUMS.txt) for verified SHA-256 digests:
- `BrexSearch.exe` (`10,659,840` bytes) — `7127CB59A3A084211AF2B40A5D8E6E773008ECB95A2566CF3BC46354F35A1B08`
- `BrexSearchSetup-1.0.26-win-x64.exe` (`5,241,711` bytes) — `F3A5D720830B733709AB9C08521AE5BACAB6903F60C6A8CEBB3B0BFD10BC0B5B`
- `BrexSearch-1.0.26-win-x64-portable.zip` (`4,140,854` bytes) — `FBA0DE2C41E2AC6B85FAC2F0B8ACA64B3068BF50669DC05B0C30129E7627115F`

---

# BrexSearch v1.0.25 Release Notes

**Release Date:** 2026-12-01  
**Target Platform:** Windows 10 & Windows 11 (x64)

## Overview
BrexSearch v1.0.25 eliminates sharp 90° Win32 corners on live webpages and HTML5 video players (YouTube) inside **As a card** mode, and implements the full official Search **Appearance** controls (`WINDOW` & `TABS`) with instant live behavior across layouts, sidebar transitions, glass vibrancy, and active tab styling.

## What's New in v1.0.25
- **Native Rounded WebView2 Card Corners (BRX-016):**
  - Tracked Win32 child `HWND` handles (`find_untracked_child_hwnd`) for active tab panes, Peek cards, and WebView Side Panels in `WebViewHost`.
  - Applied DPI-scaled `CreateRoundRectRgn` + `SetWindowRgn` clipping (`10px` radius for active panes / `12px` for Peek cards) synced with `pageAsCard` & `keepCardInFullScreen`, automatically clearing regions (`0px`) in **Edge to edge** mode.
  - Added `1px * dpr` border inset inside `#stage-slot` in `scheduleGeometrySync` so the subtle CSS hairline frames rounded pages and hardware-accelerated video cleanly with zero protruding corners.
- **Full Official Appearance Settings (`WINDOW` & `TABS`):**
  - **WINDOW:** Added visual 4-card **Tabs** layout picker (`Top`, `Left`, `Right`, `Icons only`), `Hide the column until the pointer reaches the edge` + edge hover reveal, `Slide the column in and out`, `Ctrl+S makes the column icons only`, 2-card **The page as a card** selector (`As a card` vs `Edge to edge`), `Always show the address bar`, `Glass` toggle, `Glass style` (`Frosted` | `Liquid`), and real-time `Transparency` (`glassClear`) & `Grain` (`glassGrain`) sliders.
  - **TABS:** Added `Liquid Glass tab`, `Tabs show` (`Letters` | `Site icons`), `High contrast text`, `Show how far you've read` scroll progress fill, `Tabs give when pressed`, and `Show the bookmarks bar`.
  - **Polish & Deep Links:** Refined the `56px` `Icons only` rail (`#app-shell.layout-icons`) to prevent label wrapping or control overlap, and added `search://settings/<section>` deep-link routing (e.g. `search://settings/appearance`).

## Distribution Artifacts & SHA-256 Checksums
See [CHECKSUMS.txt](file:///c:/Users/thril/Desktop/Search/BrexSearch/dist/CHECKSUMS.txt) for verified SHA-256 digests:
- `BrexSearch.exe` (`10,638,336` bytes) — `05AC5C232790777806EFC43FB379953F2EA51D6E9922B6DE5C064DB6C594A8D0`
- `BrexSearchSetup-1.0.25-win-x64.exe` (`5,237,274` bytes) — `DDB3E56CB428DAC31F8E4A481D434AF1C9BCE2F6D4247E022CD1BC27D472F3B0`
- `BrexSearch-1.0.25-win-x64-portable.zip` (`4,132,423` bytes) — `486EDACD88B4738AF7FCA7987EB2A0B44020E3DEAE4730B19CE0B8B24AE705A5`

---

# BrexSearch v1.0.24 Release Notes

**Release Date:** 2026-12-01  
**Target Platform:** Windows 10 & Windows 11 (x64)

## Overview
BrexSearch v1.0.24 incorporates visual polish, UI consistency fixes, memory/process optimizations, and resilient page-loading behaviors derived from the official `driceroland/Search` repository (`Design.swift`, `Side.swift`, `Toolbar.swift`, `AtRest.swift`, `Sleep.swift`, `DNSRetry.swift`, `LoadTurns.swift`).

## What's New in v1.0.24
- **Official `Search` UI Alignment & Fixes (BRX-015):**
  - Embedded the official crisp vector pill-with-S-cutout `Logomark` SVG on Home New Tab, Welcome modal, and brand headers.
  - Adopted `Design.swift` translucent `Greys` tokens, `--radius-card: 10px`, `232px` default sidebar width, light-mode `.modal-scrim`, and `EdgeGrip` floating pill handles across sidebar, split view, and a newly resizable Side Panel.
  - Added `AtRest` URL domain formatting (`www.` stripped, dimmed subdomains/ports, emphasized registrable domain, amber `Not secure` indicator on plain HTTP).
  - Fixed Maximize/Restore titlebar icon state, wired Privacy `Proxy Mode` + host/port config, added `Always show address bar above page` + `Reduce animations` settings, added double-click empty sidebar space for New Tab, added `Put to Sleep` + `Copy Address` tab context menu items, and upgraded `Ctrl+K` Tab Switcher with arrow-key grid navigation and hover `×` close buttons.
- **RAM, Process & IPC Optimizations (BRX-014):**
  - Integrated `ICoreWebView2_19::SetMemoryUsageTargetLevel(LOW / NORMAL)` for background vs. foreground tabs, deep-sleep WebView2 controller reclamation (`15m` / `8m` on battery + 16-controller cap), and `ICoreWebView2Controller2::SetDefaultBackgroundColor` to eliminate white tab flashes.
  - Eliminated multi-MB unsolicited `CapturePreview` encoding on every page load, gated 30 KB page-text extraction to when AI Side Panel is open, cached Windows Registry / Windows Hello OS checks, capped state history slices, and moved `hover_link` to a lightweight JSON fast-path + coalesced `WindowEvent::Wake` UI syncs.
  - Added `--renderer-process-limit=10`, `--enable-features=QuickIntensiveWakeUpThrottlingAfterLoading`, and an automatic `WebView2RuntimeData_Secondary` fallback if another instance holds incompatible browser flags.
- **Loading Reliability (`DNSRetry`):**
  - Added automatic `1s -> 3s -> 8s` backoff retries for `HOST_NAME_NOT_RESOLVED`, `DISCONNECTED`, `CANNOT_CONNECT`, and `TIMEOUT` navigation failures with live attempt feedback.

## Distribution Artifacts & SHA-256 Checksums
See [CHECKSUMS.txt](file:///c:/Users/thril/Desktop/Search/BrexSearch/dist/CHECKSUMS.txt) for verified SHA-256 digests:
- `BrexSearch.exe` (`10,614,784` bytes / `10.12 MB`) — `85E563E24A55BECDA7851F8AA26EBA5C1805BA4A51F135B5062252C34A4651C5`
- `BrexSearchSetup-1.0.24-win-x64.exe` (`5,231,938` bytes / `4.99 MB`) — `21D19F0E9FC7A20744505B872A76D66C28340015676A8A59AC496D3B4C587E16`
- `BrexSearch-1.0.24-win-x64-portable.zip` (`4,126,579` bytes / `3.94 MB`) — `A43F4A7E9888C272DF6EFCBCDBA9D9CE2937638C7A01B2FAFB4EAA2DCB6C0C75`

---

# BrexSearch v1.0.23 Release Notes

**Release Date:** 2026-11-30  
**Target Platform:** Windows 10 & Windows 11 (x64)

## Overview
BrexSearch v1.0.23 resolves a critical display scaling bug (**BRX-013**) where maximizing the window or snapping it on high-resolution displays caused the child WebView2 controllers to remain frozen at the default unmaximized window rect (`1320x860`), creating a black void across the right and bottom screen regions.

## Key Fixes & Improvements in v1.0.23
- **Seamless Window Maximize & Bounds Sync (BRX-013):**
  - Resolved re-entrant `RefCell` borrow collisions during synchronous Win32 `ShowWindow` and `SendMessageW(WM_NCLBUTTONDOWN)` dispatch by introducing a thread-safe `pending_resize` queue in the main application loop.
  - Added direct client bounds querying and layout enforcement in `process_command` immediately after `MaximizeRestore`, `DragMove` (Aero Snap), and `ToggleFullscreen`.
  - Upgraded `scheduleGeometrySync` in `app.js` with direct `ResizeObserver` observation on `#stage-slot` and immediate synchronous execution on window resize events, preventing dropped animation frames.
  - Added double-click titlebar / drag region to maximize and restore the window, matching native Windows and Arc behavior.
  - Verified with live automated screenshots on full HD displays (`1920x1024` client rect) showing zero black borders, centered dusk reader styling, and pinned topbar controls.

## Distribution Artifacts & SHA-256 Checksums
See [CHECKSUMS.txt](file:///c:/Users/thril/Desktop/Search/BrexSearch/dist/CHECKSUMS.txt) for verified SHA-256 digests:
- `BrexSearch.exe` (`10,533,888` bytes / `10.05 MB`) — `22D6DE565188F4EE8D0D0B9E825792290870875E9922544E89C9553FF80F8AC3`
- `BrexSearchSetup-1.0.23-win-x64.exe` (`5,212,075` bytes / `4.97 MB`) — `6541F5931B0DAD05730F49696FF57187D70B77CBCF86FF071D3C0FE04FF25C80`
- `BrexSearch-1.0.23-win-x64-portable.zip` (`4,097,550` bytes / `3.91 MB`) — `509211982755315AC83B6DF6EE3773D19A4230F719BFA4F40653D4B41894FF7B`

---

# BrexSearch v1.0.22 Release Notes

**Release Date:** 2026-11-29  
**Target Platform:** Windows 10 & Windows 11 (x64)

## Overview
BrexSearch v1.0.22 is the initial production release of the pure native Rust rebuild of `Search.app` for Windows, engineered to deliver crisp Chromium WebView2 rendering, multi-pane Split View, OKLab Space aesthetics, and hardware-native Windows security in a single ~10 MB executable.

## Key Capabilities Included
- **Native Win32 + Static WebView2 Engine:** Eliminates external XAML/WinAppSDK runtime dependencies for rock-solid startup, smooth borderless resizing, DWM Mica/Acrylic glass, Per-Monitor V2 HiDPI crispness, and friendly Win32 WebView2 Evergreen Runtime diagnostics if missing.
- **ArcInstaller-Inspired Polish & Error Recovery:** Features elevated `20px`-squircle onboarding (`Midnight Dark` / `GhostWhite Light #F8F8FF` look switcher), signature dual-layer `2px`/`4px` pill progress indicators on page loading & downloads, conversational failed-navigation recovery cards (`Try Again` / `Search Google` / `Dismiss`), and resilient monogram favicon fallbacks.
- **Workspaces, Profiles & Split View:** Left/Right/Top/Icons tab layouts, 3-column Pin Squares, Pin Folders, Live RSS Feeds, Tab Groups, Space-isolated cookies/sign-ins, and up to 4-pane resizable Split View.
- **Privacy, Shield & Encryption:** Network ad/tracker & YouTube ad telemetry blocking, click-tracker query stripping, `Sec-GPC: 1`, HTTPS-First, interactive element hiding (`Site Veil`), Dusk darkening, and Windows DPAPI + Windows Hello credential protection.
- **AI Assistant & Importers:** Streaming multi-provider AI page Q&A with prompt-injection defenses, Chrome Web Store / unpacked extension loader, Folder Sync, and 1-click importers for Chrome, Edge, Brave, Vivaldi, Opera, Arc, Firefox, and Zen.

## Distribution Artifacts & SHA-256 Checksums
See [CHECKSUMS.txt](file:///c:/Users/thril/Desktop/Search/BrexSearch/dist/CHECKSUMS.txt) for verified SHA-256 digests:
- `BrexSearch.exe` (`10,530,304` bytes / `10.04 MB`) — `B5E0AE8189A30B2B7E38DB3953E846A664DBFB0F02F4B47776D82D0C92DF42FB`
- `BrexSearchSetup-1.0.22-win-x64.exe` (`5,212,003` bytes / `4.97 MB`) — `72521037DC4F5AE7D0E6AD64E1A6EBA5B7467FD98D5F23EB26F04E93CE150ACA`
- `BrexSearch-1.0.22-win-x64-portable.zip` (`4,096,620` bytes / `3.91 MB`) — `FD0BDD10E816A7AA6904803BB00BAA0624914D61A8DCFC7998C0C3B04B4A0BD3`
