# Frontend Architecture (React + TypeScript + Vite)

The BrexSearch 2.0 browser chrome is a modular **React 19 + TypeScript + Vite + Zustand + Lucide Icons** web application located in `BrexSearch/frontend/` and served exclusively from `brex://app/`.

## Directory Structure

```text
frontend/src/
├── app/
│   └── App.tsx                      # Root shell, keyboard shortcuts, theme variables, modals
├── components/
│   ├── ArcProgressBar.tsx           # Download progress bar indicator
│   ├── Favicon.tsx                  # SQLite brex://app/favicon loader + Google S2 & monogram fallback
│   ├── FloatingOverlays.tsx         # FindBar, DevAndStyleBar, Toast, HoveredLinkBubble, UpdateBanner
│   └── ResizeHandles.tsx            # Frameless Win32 WM_NCHITTEST edge/corner drag grips
├── features/
│   ├── ai/AiSidePanel.tsx           # Resizable AI Assistant right sidebar (multi-provider)
│   ├── appearance/
│   │   ├── HomeScreen.tsx           # New Tab page with Horizon/Gradient/Solid backdrops
│   │   ├── StageSurface.tsx         # Internal routes, Split View panes & splitters, native CEF cutout
│   │   └── TopBar.tsx               # Navigation bar, Top Strip tabs, Bookmarks Bar, Win32 caption buttons
│   ├── bookmarks/BookmarksPage.tsx  # Bookmark tree viewer, search filter, folder creation, HTML export
│   ├── decks/DecksStudioModal.tsx   # Presentation deck generator, slide editor, live preview
│   ├── downloads/DownloadsPage.tsx  # Full download history, open/reveal Explorer actions
│   ├── extensions/
│   │   ├── ArchiveAndImportPage.tsx # Auto-archived tabs restore + Chromium/Arc/Firefox Importer
│   │   └── SecondaryModals.tsx      # Themes, Profiles, Link Rules, Site Controls, Downloads, Consent, Quit
│   ├── history/HistoryPage.tsx      # Searchable history viewer & clear controls
│   ├── meetings/MeetingsModal.tsx   # Better Meetings Call+Notes splits & Split Presets manager
│   ├── passwords/PasswordsPage.tsx  # DPAPI vault credentials + Contact Autofill card
│   ├── settings/
│   │   ├── SettingsPage.tsx         # 12-section settings hub
│   │   ├── WelcomeModal.tsx         # 5-step interactive Setup Tutorial Wizard
│   │   └── WhatsNewPage.tsx         # Release notes internal page
│   ├── spaces/
│   │   ├── Sidebar.tsx              # Favorites grid, Pin/Live RSS folders, Nested Groups, Media Pill, Spaces
│   │   └── SpacesDialModal.tsx      # 8 official swatches + interactive 0–11 OKLab rotary dial & 7-seg LCD
│   └── tabs/
│       ├── OmniboxModal.tsx         # Floating glass search & command palette
│       ├── SwitcherAndPeekModals.tsx# Ctrl+Tab visual tile switcher & Link Peek modal
│       ├── TabContextMenu.tsx       # Context actions (pin, split, mute, sleep, rename, group, move)
│       └── TabRow.tsx               # Draggable, inline-renamable tab item with progress/sleep badges
├── hooks/useLayoutGeometrySync.ts   # ResizeObserver stage/split pane rectangle publisher
├── services/ipc.ts                  # Safe typed wrapper over window.brexChrome & __brexOnHostMessage
├── stores/browserStore.ts           # Zustand global store syncing snapshots, omnibox & find state
├── styles/{tokens,shell,modals}.css # CSS custom properties, glass wash, OKLab dial & modal styling
└── types/browser.ts                 # Strict TypeScript interfaces matching serde camelCase Rust structs
```

## Build-Time Asset Embedding

`crates/brex_app/build.rs` scans `frontend/dist/` during Cargo compilation and generates `OUT_DIR/frontend_assets.rs` mapping `/index.html`, `/assets/app.js`, and `/assets/index.css` via `include_bytes!`. No external Node/Vite server needs to run when launching `BrexSearch.exe`.

## Layout Geometry Synchronization

Chromium child browsers render directly inside native Win32 child `HWND`s layered inside `#stage` (single view) or `[data-split-pane="<tabId>"]` (split view). `useLayoutGeometrySync` debounces `ResizeObserver` and window resize events to `requestAnimationFrame` and posts pixel-scaled coordinates (`devicePixelRatio`) plus modal occlusion state via `set_layout_geometry`. When `fieldHidesPage` is disabled, opening the Omnibox keeps the live web tab visible underneath the frosted glass card.
