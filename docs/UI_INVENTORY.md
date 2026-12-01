# UI Inventory: `Search.app` (`Search.dmg`)

**Design Philosophy (Observed from Strings & Structure):**  
*"A browser with nothing in the way... as little around the page as we could manage."*  
All in-app iconography uses **SF Symbols** (zero bundled image sprites in `Assets.car` aside from `AppIcon`). Surface styling centers on **translucent glass / vibrancy** tinted by the active Space's color/gradient (`OKLab` perceptual color space), optional **rounded card framing** around the web viewport (`CardClip`, `CardEdge`), minimal hairline dividers (`Rule`), and smooth sliding/spring motion (with full Reduce Motion / Reduce Animations support).

---

## 1. Visual Brand Identity
- **App Icon (`AppIcon.icns` / `Assets.car`):** Rounded square white squircle containing a centered dark charcoal (`~#171717`) horizontal capsule/pill with a crisp white sans-serif **`S`** on the left (`Logomark` — evoking Search's signature floating address pill).
- **Typography:** macOS system sans-serif (`-apple-system` / SF Pro) for UI chrome; Reader Mode uses `ui-serif, Georgia, "Times New Roman", serif` body (`18px`, `line-height: 1.72`) with sans-serif headings (`30px`) and `ui-monospace` code blocks (`14px`).
- **Themes & Materials (`Look` & `GlassStyle`):**
  - Appearance: `Light`, `Dark`, `System`
  - Window Chrome Material: Solid / opaque hairline (`cards` off) **or** Translucent Glass (`frosted` / `liquid` on macOS 26+) tinted by Space solid color or multi-stop gradient (`colours`, `angle`, `grain`, `strength`: `subtle` / `rich` / `vivid`).

---

## 2. Main Browser Window (`ContentView` / `SceneRoot`)

### 2.1 Top / Edge Drag & Traffic Light Region (`DragStrip`, `Lights`, `RestingLights`)
- Borderless / full-size content view (`NSWindow`) with custom window-button placement (`Lights`) and double-click-to-zoom/fill (`AppleActionOnDoubleClick`).

### 2.2 Navigation & Tab Chrome (`TabsLayout`: `top` | `left` | `right` | `icons`)
1. **Sidebar Mode (`SideBar` — Left or Right, resizable width, auto-narrows `<200pt` to icon strip, or hides to edge with hover reveal / `Cmd+S` fold):**
   - **Header / Helm (`Helm`):** Back, Forward, Reload (individually hideable), Sidebar fold button (`sidebar.foldButton`), optional top action buttons (`doorsUp`: Bookmarks, Extensions, Downloads), and **Space Header / Switcher** (`SpaceDot` single icon menu OR `SpaceButtons` one-button-per-space strip).
   - **Optional Address Bar (`AddressLine`):** When `Always show the address bar` is on, shows a compact or medium (`small`/`medium`) pill above the page or sidebar; otherwise clicking the active tab or pressing `Cmd+L`/`Cmd+T` opens the Omnibox.
   - **Optional Bookmarks Bar in Sidebar (`SideBookmarks`):** Shows bookmarks/folders at top of sidebar (`bookmarks.side`).
   - **Pinned Area (`PinGrid` & Pinned Rows `PinTree`):**
     - **Pin Squares (`PinSquare`):** Grid of site icons/letters with live audio speaker badge (`CornerSpeaker`), unread count badge (`UnreadBadge`), hover preview card (`PinPreviewCard`), and `Cmd+1..9` shortcut badge (`TabShortcutNumber`).
     - **Pinned Rows (`SideRow` / `PinFolderHeading`):** Named pinned tabs + collapsible nested folders (`up to 3 levels`) + RSS/Atom **Live Folders** (`FeedItemRow`).
     - **Divider & Clear Action (`KeepLine`):** Separates pinned items from loose tabs with a `Clear` button to archive/close loose tabs.
   - **Tab Groups & Loose Tabs (`GroupHeading`, `GroupBand`, `SideRow`, `IconTile`, `SplitTabItem`):**
     - Colored vertical `GroupBand` brackets, collapsible group header with inline rename & color picker.
     - Tab rows showing site icon or letter (`Glyph`: `icons` | `letters`), title (or URL on active tab), scroll-progress fill (`ReadingFill`), close `×`, mute/speaker (`Speaker`), agent indicator (`AgentMark`), or sleeping-tab dim.
     - Split-pane tabs grouped visually (`SplitTabHalf` / `IconPair`).
   - **Sidebar Footer (`SideFoot`):**
     - **Active Background Media Player (`PlayerRow`):** Shows title + play/pause/skip + jump-to-tab when another tab plays audio.
     - **Active Coding Agent Bar (`AgentBar` / `AgentStatus`):** Shows `<Agent> is using Search` + `Stop` button.
     - **Update Ready Pill (`UpdateNoticeRow`):** `Update ready` + `Restart` + `×`.
     - **Footer Doors (`Door`):** Extensions (`puzzlepiece.extension`), Bookmarks (`BookmarkDoor`), Downloads (`FetchDoor` with progress ring & completion check), Profile badge (`ProfileBadge`), New Tab `+`.
2. **Top Tab Strip Mode (`TabBar`):**
   - Horizontal scrollable tab pills (`TabPill`) with `Helm` on left, pinned squares, colored group indicators (`GroupBand`), action buttons at row end, and optional Bookmarks Bar (`BookmarksBar` with `»` overflow menu `More`) directly below.

### 2.3 Web Viewport & Stage (`PaneStage` / `SplitStage` / `WebStage`)
- Hosts 1 to 4 `Page` webviews (`CardClip` rounded card with ambient Space tint gap, or edge-to-edge full bleed).
- **Split Dividers (`PaneDivider`):** Draggable horizontal/vertical dividers; hover pill controls (`SplitPaneControls`: move left/right, swap, equalize, remove from split, close).
- **Developer Mode Bar (`DevBar`):** Floating corner bar on `localhost`/`.test`/dev sites showing full URL, Web Inspector button, Reload Ignoring Cache, and Toggle Cache Off.
- **Status Bubble (`LinkBubble` / `LinkStatus`):** Bottom corner hovered-URL pill (`showsLinks`).
- **Find Bar (`FindBar`):** Floating pill with search input, `3 of 17` counter, Match Case, Whole Words, Prev/Next, Close.
- **Web Page Dialogs (`PaneQuestionCard`):** Inline per-pane JS `alert`, `confirm`, `prompt`, plus `CaptureQuestion` / `ScreenQuestion` / `CertificateAsk` / `PasswordOffer` / `ApplePairingCard` / `AccountList` anchored over the page or under focused form fields.
- **Blank / New Tab Page (`HomeGrid` + `HomeTiles` + `HomeBackground`):**
  - Procedural or image wallpaper (`HomeTheme`: `off`, 10 scenic procedural themes `openRoad`..`monsoonForest`, 10 `StickerPack` themes, `solid`, `gradient` with 5 presets, `custom` image, daily shuffle, tuning sliders: `intensity`, `density`, `scale`).
  - Up to 12/16 editable, draggable **Site Tiles / Chips** backed by the `Home` bookmark folder.
  - Inline prompt for `Want Search on your iPhone?` (`IPhoneAskNewTab`, dismissible).

---

## 3. Floating Panels, Popovers & Overlay Windows

| Component | Type | Purpose & Controls |
|---|---|---|
| **Omnibox / Command Bar** (`Omnibox`, `AddressField`) | Modal overlay (window- or viewport-centered, optionally blanking background) | Unified URL/search/command/tab/bookmark/history input with instant suggestions, `Shift+Return` secondary search label, `Tab` for site search, keyboard ↑/↓ selection. |
| **Global Launcher** (`LauncherPanel`, `LauncherView`) | System-wide floating NSPanel | Triggered from any app via global hotkey; searches/opens URL in Search window or `LittleWindow`. |
| **Tab Switcher** (`TabSwitcherOverlay`) | Centered translucent overlay (`Ctrl+Tab`) | Visual thumbnail card grid of recently used tabs + `Ctrl+W`/`R`/`M`/`O` quick actions. |
| **Site Information Card** (`SiteCardPanel`, `SiteCard`) | Popover anchored to active tab / address icon | TLS/connection safety summary + `Show Certificate…`, `Block Ads and Trackers` toggle, `Darken This Site` toggle, `Don't Float Videos Here`, `Play Sound by Itself`, `Keep This Site Awake`, `Developer Mode`, `Edit Site Style…`, `Hide Elements…`, and per-site Permissions (`Camera`, `Microphone`, `Location`, `Notifications`: Ask/Allow/Block). |
| **AI Assistant Panel** (`AssistantPanel`) | Popover / slide panel (`View > Ask About This Page…` / `Summarize`) | Shows page title, prompt-injection warning banner if detected, streaming Q&A turns, draft input (`Ask about this page…`), provider/model status, and privacy note. |
| **Space Color & Gradient Picker** (`SpaceLookPicker`) | Popover (`Space Menu > Colour…`) | Solid color swatches + multi-stop gradient editor, angle, grain slider, strength (`subtle`/`rich`/`vivid`). |
| **New Space Card** (`NewSpaceCard`) | Popover / sheet | Space name, SF Symbol/emoji icon, shared sign-ins vs signed-out toggle (`sharesSignIns`), profile selector. |
| **Link Chooser Panel** (`LinkChooserPanel`) | Floating NSPanel | Triggered when external links arrive (`asksSpaceForLinks`); lists Spaces with `1–0` shortcuts, `Return` to open, `Space: Always` to save domain rule. |
| **Little Window** (`LittleWindow`, `LittleView`) | Compact floating browser window | Opens external links or `Open in Small Window`; top bar with `Open in Search (Cmd+O)`, URL/title, close. |
| **Peek Panel** (`PeekPanel`) | Overlay card inside window (`Shift+Click` on link/pin) | Previews clicked link over current page with `Open as a tab (Cmd+O / Cmd+Return)`, `Keep beside this page (Opt+Cmd+Return)`, `Esc` close. |
| **Floating Video Window** (`Float`, `Controls`) | Always-on-top mini panel | Borderless dark video frame with hover scrim: Close, Tuck/Minimize, Return to Tab, Play/Pause, Rewind/Forward 15s, Scrubber bar; supports flick-to-corner gesture. |
| **Meet PiP Window** (`MeetPiPWindow`) | Always-on-top mini panel | Hosts Google Meet's `documentPictureInPicture` document with live call tiles & controls. |
| **Side Panel** (`SidePanelView`) | Resizable left/right docked panel | Hosts any tab (`Open in Side Panel`), quick AI websites (`Claude`, `ChatGPT`, `Gemini`, `Perplexity`), Extension side panels, or Downloads (`DownloadsPanel`). |
| **Downloads Float / Panel** (`DownloadsFloat`, `DownloadsPanel`) | Floating popover or side panel | Active transfers (`Pause`, `Resume`, `Retry`, `Cancel`, stalled status), recent OS screenshots (draggable onto pages!), finished files (`Open`, `Reveal`, `Copy Address`, drag-out file, `Forget`). |
| **Element Hider & Style Panels** (`Curtain` HUD, `HiddenPanel`, `StylePanel`) | Floating HUD bar + popover | Top black pill HUD (`Click anything to hide it · Alt-click all like it · Up/Down wider, narrower · Cmd+Z undo · Esc done`); `Hidden on This Site` list; live CSS editor (`StylePanel`). |
| **Agent Consent Question** (`AgentQuestion`) | Sheet / bar in browser window | Displays `<Program> wants to use Search`, checkboxes for `Let it see my open tabs` and `Always allow` (for signed Claude Code), `Allow` / `Refuse`. |
| **Full-Screen Esc Reminder & Pointer Lock** (`ReminderPanel`, `PointerLockPanel`) | Floating dark toast pill | `"Press Esc again to exit full screen"` and `"Press Esc to show your pointer"`. |
| **Welcome, What's New & Opt-In** (`WelcomePanel`, `WhatsNewCard`, `OptInForm`) | Onboarding / Release Notes cards | First-run setup (iCloud Sync, Handoff, Import, Layout Left/Top, Set Up Like Arc, Default Browser, Email opt-in); versioned changelog modal (`WhatsNewCard`). |

---

## 4. Internal Pages (`InternalPage.Kind` — Opened as Tabs)

### 4.1 Settings (`SettingsPanel` — Searchable via `Cmd+F`)
12 sidebar categories with search field (`SettingsPanel.FindField`):
1. **`General`:** Default browser button, Email links (`mailto:` -> None / Gmail / Outlook.com / Fastmail / Proton Mail + make default email app), Bring Things Over, Export Spaces (HTML / JSON), Sync with iCloud (toggle + status + Delete iCloud Data), Handoff toggle, Sync Macs through a folder (toggle + folder picker), Confirm before quitting, Downloads folder + Ask where to save + Always show button + Show screenshots in Downloads + Open downloads in (Tab / Popover / Panel).
2. **`Appearance`:** Theme (`Light` / `Dark` / `System`), Darken light pages (`Dusk`), Chrome's colors in Web Inspector, Keep Web Inspector dark, Tabs layout (`Top` / `Left` / `Right` / `Icons`), Sidebar hides until edge, Slide column, `Cmd+S` makes column icons only, Narrow sidebar to icons, Page as card + Keep card in full screen, Back/Forward/Reload on left, Compact tab strip, Always show address bar, Fade scrollbars, Translucent glass + Frosted/Liquid style, Liquid Glass tab indicator, Roomy tabs, Buttons at top, Hide individual toolbar/footer buttons, What's playing in sidebar, Tabs show (Icons/Letters), High contrast text, Reading progress fill, Unread counts on pins, Tabs give when pressed, Bookmarks bar toggles (Show / In sidebar / Icons only / New tabs only), Low Power Mode, Animate downloads, Reduce animations.
3. **`Themes`:** Blank/New Tab background chooser (`HomeTheme` families: Off, Scenic Walls, Stickers, Solid, Gradient, Custom Image) + Daily Shuffle + Intensity / Density / Scale sliders.
4. **`Tabs`:** New tab position (`After current`, `Top`, `End`), Front links beside page, Leave new tab after last, Keep window after last (`Cmd+W`), Closing goes back, `Cmd+Z` reopens tab, `Ctrl+Tab` switcher order & pin exclusion, Load background tabs lazily, Open sized pop-ups in small windows, Sleep tabs (`never`..`sooner`) + Dim sleeping tabs, Auto-close inactive tabs (`never`..`month`), Show tab numbers while `Cmd` held, Show address on active tab, Click active tab edits address / keeps name / renames, Same tabs in every window, Home bookmarks grid / Site tiles on new tab.
5. **`Browsing`:** Search engine (`Engine`), Custom URL + Suggestions URL, Shift-Return second engine, Engine suggestions toggle, Return takes top suggestion, Site search keywords table (`SearchSite` + custom `Keyword`), Open links from other apps in small window, Go to existing tab, Read site's own Markdown, Reader follows light/dark, Floating video style (`Search` / `System`), Auto-float on leave + Minimize button, Google Meet mini window, Videos wait for click, Space/Arrows control videos, Press Esc twice in full screen, Keep window in use during full screen, Translation language + Always Translate list, Default page zoom, Capture… & Copy captures only, Move/resize with Hide Elements, Edit Site Style toggle, Smoother 120 Hz scrolling (`FastPages`: `never` / `onPower` / `always`).
6. **`Spaces` (`Spaces & Pins`):** `Set Up Like Arc` one-click preset (+ Undo), Enable Spaces, `Cmd+1..9` switch spaces, One button per space, Profiles list (`ProfilesSettings` — create, reorder, delete), Profiles in one window, Send links to a space + rules list (`SpaceRouteList`) + fallback space, Ask which space for links from other apps, Pins keep their site, Pins as rows, Preview pins on hover, Folders in pinned rows, `Cmd`-click pin opens new tab, Links from pinned tabs open in new tab.
7. **`Passwords`:** Saved passwords searchable list (`PasswordsPanel` — site groups, reveal, copy with Touch ID, add manually, delete), Offer to save passwords, Fill in sign-ins, Ask for Touch ID before filling, Passkeys toggle, Apple Passwords pairing card (`ApplePasswordsCard`), Fill in contact details (`MeCard`).
8. **`Privacy`:** Block ads and trackers (`Shield`), Prevent cross-site tracking, Remove click trackers, Global Privacy Control, Try HTTPS first, Let sites ask for notifications, Site permissions inspector (`PermissionSites` — filter by Camera/Mic/Location/Notifications/Pop-ups, reset per site), Browser proxy settings (`ProxySettings` — Off/System, HTTP, SOCKS5 + auth), Hold History duration & Clear Browsing Data.
9. **`AI` (`AISettings`):** Enable AI toggle, Provider selector (`This Mac`, `Anthropic`, `OpenAI`, `Gemini`, `OpenRouter`, `Ollama`, `LM Studio`), Model selector / refresh, Local engine download/remove (`Qwen3 1.7B`), API key entry / OpenRouter OAuth sign-in / `Forget every key`.
10. **`Extensions`:** Extension list (enable/disable, version, `From Chrome Web Store` badge, private-tab toggle, `Sites` access mode `All`/`Some`/`Click` + domain editor, Reload, Remove, Errors/Pending Updates), Install from Chrome Web Store link/ID, Load Unpacked folder, Bring from another browser, Import from Safari apps toggle, Screen recording grants (`Recorders`).
11. **`Keyboard` (`Keyboard & Mouse`):** Global Launcher toggle + shortcut recorder + open-in-small-window toggle, `Ctrl+Tab` key, Backspace goes back, Middle-click autoscroll, Smooth wheel scrolling, Bounce at top/bottom, Hold swipe for history, Searchable custom Shortcuts table (`ShortcutsPage` grouped by Menu section + Extension commands + Reset to Default / Reset All).
12. **`About`:** Version & build, Auto-update toggle, Show update ready pill, Check/Install/Restart updates, Release Notes button, Send Feedback, Email newsletter & Search for iPhone beta opt-in, **Developer** subsection (DevTools Lite / Full package installer, Developer Mode for local sites, `Let a script drive Search` `--test`/`bench`, `Let coding agents use Search` + Remembered Agents revocation list).

### 4.2 Other Internal Pages
- **`History` (`HistoryPanel`):** Grouped by day, instant search across titles/URLs/indexed page text, Clear Browsing Data, delete individual entries, plus `Tabs on Your Other Devices` (`DeviceTabs` via iCloud).
- **`Downloads` (`DownloadsPanel`):** Active + historical (`Loot`) downloads + recent OS screenshots.
- **`Bookmarks` (`BookmarksPanel`):** Searchable outline tree (`BookmarkOutline`), drag-and-drop reordering/nesting (`Zone`: `before`/`into`/`after`), inline rename, new folder, `Open All`.
- **`Archive` (`ArchivePanel`):** Searchable list of auto-closed tabs (kept 30 days) with "Open again in this space" & remove.
- **`Bring Things Over` (`ImportPanel`):** Detected browsers list with counts preview (`bookmarks`, `places`, `passwords`, `extensions`, `session`), checkboxes per data type, folder chooser for sandbox/manual profile pick, Safari ZIP / Bookmarks HTML / Passwords CSV / Search Spaces JSON file importer, live progress bar (`FileImportJob`).

---

## 5. Menu Bar & Command Structure (`Command.Section` & Observed Menu Titles)

Observed top-level menu sections (`Search.Command.Section`):
1. **`App` (`Search`):** About Search, What's New…, Check for Updates… / Download Update… / Restart to Update, Settings…, Send Feedback…, Search for iPhone…, Quit Search (`Cmd+Q`).
2. **`File`:** New Tab (`Cmd+T`), New Private Tab (`Shift+Cmd+N`), New Window (`Cmd+N`), Open Location / Address (`Cmd+L`), Open File… (`Cmd+O`), Close Tab (`Cmd+W`), Close Window (`Shift+Cmd+W`), Reopen Closed Tab (`Shift+Cmd+T`), Save Page As… (`.webarchive`), Export as PDF…, Print…, Bring Things Over…, Export Spaces…, Stop Agent (`Ctrl+Opt+Cmd+.`).
3. **`Edit`:** Undo (`Cmd+Z`), Redo, Cut/Copy/Paste, Paste and Match Style, Copy Clean Link (`edit.copyCleanLink`), Find on Page (`Cmd+F`), Find Next (`Cmd+G`), Find Previous (`Shift+Cmd+G`), Spelling and Grammar (`Correct Spelling Automatically`, `Show Inline Predictions`), Substitutions (`Show Substitutions`, `Smart Quotes`, `Smart Dashes`, `Text Replacement`).
4. **`View`:** Stop/Reload (`Cmd+R`), Reload Page From Origin (`view.reloadOrigin`), Back (`Cmd+[`), Forward (`Cmd+]`), Actual Size / Zoom In (`Cmd++`) / Zoom Out (`Cmd+-`), Show/Hide Sidebar (`Cmd+S`), Show Tabs in Sidebar / Show Sidebar as Icons Only / Show Sidebar Titles, Show/Hide Bookmarks Bar, Open/Close Side Panel, Reading Mode (`Shift+Cmd+R`), Ask About This Page… / Summarize Page, Translate Page, Float Video (`Shift+Cmd+P`), Capture…, Darken This Site (`Shift+Cmd+D`), Pause Darkening (`Opt+Shift+Cmd+D`), Edit Site Style…, Hide Elements…, Hidden on This Site…, Web Inspector / Developer Tools (`Opt+Cmd+I`), JavaScript Console (`Opt+Cmd+J`), Developer Mode (`Opt+Opt/Shift+Cmd+I`), Enter/Exit Full Screen (`Ctrl+Cmd+F`).
5. **`Tabs`:** Next Tab, Previous Tab, Switch to Recent Tab (`Ctrl+Tab`), Search Tabs (`Cmd+K`), Duplicate Tab, Pin/Unpin Tab, Mute/Unmute Tab (`Stop Sound in Tab`), Rename Tab, Copy Address (`tabs.copyAddress`), Copy as Markdown Link (`tabs.copyMarkdown`), Add This Page to New Tabs, Open in Small Window, Split Current Page (`Opt+Cmd+N`), Focus Left/Right/Other Page (`Ctrl+Cmd+Left`/`Right`), Swap Pages, Separate Split Tabs, Close Both Pages, Fold/Unfold All Groups, Close Other Tabs, Close Tabs Below/to Right, Tab 1–9 (`Cmd+1..9` or `Ctrl+1..9`).
6. **`Spaces`:** New Space, Rename Space, Colour…, Downloads Folder, Switch Space (`Ctrl+1..9` / `Cmd+1..9`), Next/Previous Space.
7. **`Profiles`:** Switch to Profile, Previous Profile, Manage Profiles / Settings.
8. **`Bookmarks`:** Add Bookmark (`Shift+Cmd+B`), Edit Bookmark…, Show Bookmarks…, Show Bookmarks Bar, Bookmark Folders + `Open All in New Tabs`.
9. **`History`:** Show History (`Cmd+Y`), Recently Visited, Tabs on Your Other Devices (`Open All in Tab Group`), Archived Tabs…, Downloads (`Shift+Cmd+J`), Clear Browsing Data….

---

## 6. Windows ArcInstaller UI Reference Addendum (`v1.20.0.0`)
See [ARC_INSTALLER_REA.md](./ARC_INSTALLER_REA.md) for verified static IL measurements applied to `BrexSearch`: `Colors.GhostWhite` (`#F8F8FF`) light canvas accenting, `128x128` (`CornerRadius=20px`, `z=24` elevation shadow) onboarding emblem card, `DownloadProgressBar` dual-layer `2px` hairline baseline + `4px` pill progress indicator (`256px` scale), `ContentDialogs` (`10px` modal radius, `4px` button radius, `#D3D3D3` neutral secondary styling), and conversational status/error recovery copy.
