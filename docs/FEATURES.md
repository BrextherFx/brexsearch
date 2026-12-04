# Implemented Features (BrexSearch 2.0)

Every UI control listed below dispatches typed IPC actions into `AppState` and executes natively inside Chromium CEF and Win32/SQLite.

## Core Browser Capabilities

- **Multi-Tab & Private Browsing:** Create, close, duplicate, rename, pin (grid favorites or row pins), mute/unmute audio, sleep/wake, auto-archive closed tabs (30-day retention), reopen recently closed tabs (`Ctrl+Shift+T`), and open ephemeral Private/Incognito tabs (`Ctrl+Shift+N`) with empty disk cache contexts.
- **Navigation & Page Controls:** Back, forward, stop loading, reload, cache-bypass hard reload (`Ctrl+Shift+R`), per-tab zoom (`Ctrl++`/`Ctrl+-`/`Ctrl+0`), native Win32 borderless fullscreen (`F11`), Find in Page (`Ctrl+F`), native print dialog, Print to PDF (`Ctrl+P` / Export PDF), and CDP JPEG/PNG Screenshot Capture saved to `%USERPROFILE%\Pictures\BrexSearch\` + indexed in Downloads.
- **Omnibox & Command Palette (`Ctrl+L`):** Floating frosted-glass search field (preserving live page background by default when `fieldHidesPage = false`) combining instant fuzzy matches across open tabs, bookmarks, history, built-in browser commands, `!keyword` templates, and live search engine autocomplete.
- **Multi-Profile & Vertical HoloSpot 3D Member ID Pass (`ProfilesModal`, `BrexMemberIdCard`):** Create, switch, and delete isolated user profiles backed by SQLite foreign-key isolation and separate Chromium `CefRequestContext` cookie directories, paired with a WebGL2 diffraction-grating metallic Work ID card displaying First Name, Age, Role, Space accent, and pass serial (`Holo Chrome` & `Holo Dark` modes).
- **Downloads (`brex_downloads` & `DownloadsPage`):** Collision-safe filename resolution (`report (1).pdf`), traversal sanitization, live byte progress bars (`ArcProgressBar`), open/reveal in Explorer, and screenshot tracking.

## Workspace & Arc-Inspired Features

- **Spaces & OKLab 0–11 Rotary Dial (`SpacesDialModal`):** 8 official paired swatches, drag/wheel/click SVG rotary contrast dial with 7-segment LCD display (`0–11`), per-Space New Tab theme overrides, optional per-Space isolated cookies (`shares_sign_ins = false`), swipe gestures, and Smart Link Routing rules + inline rule suggestions.
- **Split View (2–4 Panes):** Horizontal/vertical split grids with draggable dividers, focused border highlight, per-pane navigation bar + inline empty-pane search box (`splitOpensSearch`), and close pane controls (`Ctrl+Alt+N`).
- **Pin Folders & Live RSS Folders:** Collapsible hierarchical pin folders plus live XML/Atom RSS feed syncing directly in the sidebar.
- **Better Meetings & Split Presets (`MeetingsModal`):** Pair a video call URL and notes document URL for 1-click synchronized split launching, alongside custom saved multi-pane Split Presets.
- **Decks Studio (`DecksStudioModal`):** Generate multi-slide decks from open Space tabs or topics, edit headings/bullets/speaker notes, customize accent color, and preview slides cleanly.
- **Visual Customization:** Dark/Light/Windows System looks paired with Win11 DWM Acrylic/Mica backdrops, frosted/liquid glass styles, clear/grain sliders, Left/Right/Top Strip/Icons-Only tab layouts, interactive edge-reveal sidebar folding (`Ctrl+S`), and New Tab Horizon themes.
- **Site Control, Veil, Dusk & Styles:** Host-level Shield & Dusk overrides, Site Veil CSS element hiding picker, Dusk darkening for bright web pages (`Ctrl+Shift+D`), DevTools inspector (`F12`), Reader Mode article overlay, and per-host Custom CSS editor (`view.style`).

## AI, Extensions, Translation & Data Import/Export

- **AI Assistant Panel (`AiSidePanel`):** Supports Offline Local Analyzer, Google Gemini, OpenAI, Anthropic, OpenRouter, Ollama, and LM Studio with DPAPI-encrypted keys, streaming responses, summarize/takeaways/deck triggers, and prompt-injection badges.
- **Extensions (`brex_extensions`):** Install from Chrome Web Store URL/ID or load unpacked folders (`manifest.json` + CRX3 parsing), toggle enabled state, manage site access & incognito permissions.
- **Page Translation (`TranslationService`):** Extracts page text via CDP and renders a dismissible translated overlay in the selected target language.
- **Browser Importer & Sync (`brex_sync`, `BrowserImportService`):** Auto-detect Chrome/Edge/Brave/Arc/Firefox profiles with preview counts, import/export HTML bookmarks, CSV passwords, Spaces bundles, and cross-device Folder Sync.
- **4-Step Arc-Inspired Onboarding & Orbital Home Wallpapers (`WelcomeModal`, `OrbitalWallpaper`):** Guides new users through Orbital (`Eclipse Noir`, `Zenith Ivory`, `Terracotta Orbit`, `Lunar Slate`) or Horizon Blue themes, Floating Omnibox/Split defaults + Demo Workspace, Shield/Dusk privacy + AI setup, and mints a live vertical HoloSpot 3D Work ID Card from the user's **First Name**, **Age**, and **Role**.
