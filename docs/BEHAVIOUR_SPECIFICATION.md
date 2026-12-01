# Behaviour Specification: `Search.app` → Windows Port

This specification defines screen-by-screen behaviour, user interaction sequences, state machines, error handling, edge cases, and Windows adaptations grounded in the static analysis of `Search.app` (`1.0.22`).

---

## 1. Application Startup, Lifecycle & Onboarding

### 1.1 First Launch & `WelcomePanel`
- **Trigger:** `_welcomed == false` on startup.
- **UI Sequence:** Multi-step onboarding flow (`WelcomePanel`):
  1. **Intro & Sync/Handoff:** *"A browser with nothing in the way."* Offers toggles for **Sync** (Folder Sync on Windows; iCloud on macOS) — noting *"Nothing starts until you leave this welcome."*
  2. **Import (`Bring things over`):** Detects installed browsers, previews counts, imports bookmarks/history/passwords/spaces without modifying source browsers.
  3. **Layout Choice (`Two ways to hold it`):** Choose **Tabs down the side** (Left) or **Across the top**, plus optional one-click **Set Up Like Arc** (turns on sidebar tabs, Spaces, pinned rows, 12h auto-close, floating `New Tab`, auto-float video, swipe-back-closes, Shift-click Peek).
  4. **Default Browser & Quick Tips:** Button to make Search the system default browser + visual shortcut cheat-sheet (`Cmd+T`, `Cmd+K`, `Cmd+,`, Split View, Side Panel) + optional email updates/beta opt-in.
- **Persistence:** Completing/dismissing sets `_welcomed = true` and starts enabled background services (Sync, Updater).
- **Edge Case:** If `start.fresh` (`Start with a fresh window`) is enabled on subsequent launches, only pinned tabs, tab groups, and named tabs restore; transient ungrouped tabs do not reopen.

### 1.2 Quit Confirmation & Session Restore
- **Rule:** If `quit.confirm == true`, `Alt+F4`/`Ctrl+Q`/`Exit` prompts *"Quit Search? Your windows and tabs will close."*
- **Session Persistence:** Atomic JSON save (`session.json`, `windows.json`, `spaces.json`, `pins.json`) on state mutation and clean shutdown.

---

## 2. Screen-by-Screen Functional Behaviour

### 2.1 Main Browser Window (`ContentView`)
- **Window Chrome & Backdrop:**
  - Borderless / custom titlebar (`ExtendsContentIntoTitleBar`) with translucent Mica/Acrylic backdrop tinted by the active Space's color/gradient (`OKLab` perceptual blending + strength `subtle`/`rich`/`vivid`).
  - Optional rounded **Page Card** inset (`layout.cards`, preserved or disabled in Full Screen per `layout.cardsFullScreen`).
- **Sidebar & Top Strip Interaction (`SideBar` / `TabBar`):**
  - **Drag-and-Drop:** Tabs can be dragged within loose tabs, into/out of `TabGroup`s, up into `PinTree` / `PinSquare`s, across to another `Browser` window, or onto the viewport edges (`SplitDropZone`) to enter Split View. Multi-selected tabs (`Ctrl+Click` / `Shift+Click`) move together and support single-step `Ctrl+Z` undo.
  - **Hover & Auto-Hide:** When `sidebar.hides == true`, moving pointer to the window edge reveals the sidebar as a floating overlay (`Fold`), retreating when pointer exits or `Cmd/Ctrl+S` toggles pin-open.
  - **Narrowing:** Dragging sidebar width below `200 DIP` (`sidebar.narrowed`) seamlessly transitions into an icon-only column (`sidebar.narrowIcons`).
- **Tab Lifecycle State Machine:**
  - `Active` → `Background` → `Sleeping` (after `sleep.after` / `tabs.sleep.pace` idle time; blocked if pinned, playing audio, active WebRTC/screen-share, `Keep This Site Awake`, or unsaved form input detected by `__officeDrafts`) → `Archived` (after `tabs.close.after` duration: `12h`, `24h`, `7d`, `30d`; excludes pinned, named, grouped, private, audio, drafts) → `Purged` (after 30 days in `Archive`).
  - Waking a sleeping tab restores scroll offset (`scrollX`/`scrollY` + scrollable container element offset) and `sessionStorage`.

### 2.2 Split View (`PaneStage` / `SplitStage`)
- **Entry:** `Alt+Click` tab/link (`links.optionSplit`), drag tab to viewport left/right/top/bottom drop zone, `Alt+Ctrl+N` (`Split Current Page`), or context menu `Open in Split View`. Supports **up to 4 panes** (`horizontal` or `vertical` axis).
- **Interaction:**
  - Draggable `PaneDivider` updates fractional `sizes` live.
  - Hovering near top of a split pane shows `SplitPaneControls` capsule (`Move Left/Right`, `Swap`, `Even`, `Remove from Split`, `Close`).
  - Focus switches via click or keyboard (`Ctrl+Alt+Left/Right` or `Focus Other Page`).
- **Error/Edge Cases:** `Ctrl+W` closes only the focused pane and leaves partner pane(s); `Close Both Pages` closes the split group; `Separate Split Tabs` unpacks panes into normal tabs.

### 2.3 Omnibox, Command Bar & Global Launcher (`Omnibox`, `AddressLine`, `Launcher`)
- **Activation:** `Ctrl+T` (new tab / floating modal if `newtab.floating == true`), `Ctrl+L` (edit current tab URL), clicking active tab/address pill, or global OS hotkey (`Shift+Ctrl+Space` or custom `LauncherKey`).
- **Resolution Pipeline (Priority Order):**
  1. **Site Search Prefix:** Typing `<keyword> + Space/Tab` (e.g., `yt cats` or `red` + `Tab`) activates `SearchSite` / `Keyword` template (`https://www.youtube.com/results?search_query=cats`), showing recent past searches for that site (`pastSearches`).
  2. **Direct URL / Host:** Valid scheme (`http://`, `https://`, `file://`), `localhost[:port]`, `0.0.0.0:port`, `.local`, `.test`, IPv4/IPv6, or valid host pattern navigates directly (applying `HTTPS-First` except local hosts/IPs). External custom schemes (`vnc://`, `ssh://`, `mailto:`) delegate to Windows/Webmail.
  3. **Merged Suggestions List:**
     - If empty input (`Ctrl+T`): shows up to 3 **Recent Places** from History (excluded in Private tabs).
     - As user types: blends **Open Tabs** (`Ctrl+T finds your open tabs`), **Pinned Tabs**, **App Commands** (`AddressCommand` & Settings pages, e.g., `"settings"`, `"downloads"`, `"dark"`), **Bookmarks**, **Weighted History** (typo-tolerant title/URL matching), and live **Search Engine Autocomplete** (disabled in Private tabs and for URLs!).
  4. **Submission:**
     - `Enter`: navigates to top suggestion (if `returnTakesTop == true` or open-tab match) or executes default search engine URL. `Up Arrow` clears auto-picked top suggestion to force literal search.
     - `Shift+Enter`: searches literal typed text using secondary `shiftEngine`.
     - `Esc` / click outside: cancels modal and restores page without navigating.

### 2.4 Blank / New Tab Home (`HomeGrid`, `HomeTiles`, `HomeBackground`)
- **Wallpapers (`HomeTheme`):** Renders `Off`, 10 scenic vector/procedural themes, 10 sticker packs, solid color, 5 gradient presets, or user-chosen custom image (copied locally into Search data dir), with `Intensity`, `Density`, `Scale` sliders and optional `Daily Shuffle`.
- **Site Chips (`HomeTiles`):** Up to 12/16 site chips synchronized with the `Home` bookmark folder (per-profile, read-only in Private tabs). Rejects invalid/non-HTTP(S) URLs, URLs with embedded credentials, duplicates, or exceeding slot limit. Supports drag reorder and keyboard reorder (`Ctrl+Arrow`).

### 2.5 Spaces, Profiles & External Link Routing
- **Spaces (`Spaces.swift`):**
  - Each Space has `id`, `name`, `icon`, `colour`, `gradient`, `strength`, `sharesSignIns`, `downloads` folder override, `profile` ID, pinned items, and tabs.
  - Moving a tab to a Space with different `sharesSignIns` (or different Profile) warns if `__officeDrafts` detects unsaved form entries, then reopens the tab in the target Space's cookie store.
  - Deleting a Space's last Profile closes its windows and wipes its cookies/history/bookmarks after confirmation.
- **External Link Routing (`Links.swift` & `LinkChooserPanel`):**
  - On external link click (from Slack, Mail, PDF, etc.):
    1. If `linksFindTabs == true` and an open tab already holds that exact URL (matching domain/page), focus that tab.
    2. Else if `asksSpaceForLinks == true`, open `LinkChooserPanel` (`1–0` number keys pick Space, `Space` saves "Always" domain rule, `Esc` cancels).
    3. Else match `SpaceRoute` rules (host + subdomains) or `spaceForOtherLinks` fallback.
    4. If `links.little.tabs == true`, open in compact `LittleWindow` with `Open in Search (Ctrl+O)` button to promote into main window.

### 2.6 Floating Video (`Float`) & Google Meet PiP (`MeetPiP`)
- **Auto-Float / Manual (`Shift+Ctrl+P`):**
  - Scans active tab `<video>` elements (`readyState >= 2`, not paused, >10s duration, >= `320x180`, audible, not a hover preview/thumbnail) or audio-only music cover (`navigator.mediaSession.metadata.artwork` for sites like YouTube Music).
  - Isolates video in a top-most borderless `Float` window; injects CSS (`html.office-floating`) hiding all sibling DOM while preserving subtitles (`.player-timedtext`) and defending the video element via `MutationObserver` across React re-renders/ad breaks.
  - Controls overlay on hover: Close (pauses or closes), Tuck/Minimize (`float.minimize`), Return to Tab, Play/Pause, ±15s seek, progress bar.
  - Returning to tab or closing Float removes `office-floating`, waits up to 400–1000ms for layout to settle, and restores original Twitch chat state if collapsed.
- **Google Meet PiP:** Injects `window.documentPictureInPicture` polyfill + `MediaSession` `enterpictureinpicture` hook + selective Chrome UA spoof (preserving native UA for `gstatic.com/video_effects` so background blur doesn't break!).

### 2.7 Privacy, Shield, Dusk, Curtain & Site Styles
- **Shield (`Shield.swift`, `YouTubeAds.swift`):**
  - Per-site toggle in `SiteCard` (`shielded`). Blocks known tracker/ad host requests, injects cosmetic `display:none` CSS rules, and on `youtube.com` / `music.youtube.com` / `youtube-nocookie.com` intercepts JSON `fetch`/`XHR` responses (`adPlacements`, `adSlots`, `playerAds`, `adBreakHeartbeatParams`, `enforcementMessageViewModel`) and accelerates any remaining `.ad-showing` video at 16x muted.
- **Dusk (`Dusk.swift`):** Algorithmic CSS/JS darkener (`__officeDusk`) active when App Appearance is Dark and per-site Dusk is enabled; preserves `<img>`, `<svg>`, and Google Docs/Sheets/Slides.
- **Curtain (`Curtain.swift`):** Interactive mode (`Hide Elements…`) attaches hover highlight box (`frame`), allows hiding single element (`Click`) or all matching elements (`Alt+Click`), adjusting CSS selector breadth (`Up/Down`), dragging/resizing (`hiding.shapes`), undoing (`Ctrl+Z`), and reviewing/restoring per-host rules in `Hidden on This Site…`.
- **Site Styles (`SiteStyles.swift`):** Live per-host CSS editor (`styles.json`), applying CSS immediately without executing user JavaScript.

### 2.8 AI Page Assistant & External Agent Control (`Assistant`, `AgentControl`)
- **AI Assistant Flow:**
  1. User triggers `Ask About This Page…` / `Summarize Page`.
  2. If Private tab and provider != local (`This Mac`), refuses cloud providers (`"In a private tab, only an AI on this Mac"`).
  3. Injects `AIPage` visible-text extractor (skips `display:none`, `opacity<0.1`, `fontSize<6`, offscreen/clipped screen-reader traps, low-contrast invisible text, and `<nav>`/`<footer>`/`<aside>`; caps at 40,000 nodes/chars; collects visible links for verification).
  4. Scans extracted text against 5 prompt-injection regexes; if matched, displays amber warning banner (`"This page has text written for an AI to follow. The answer may have been steered by it."`).
  5. Wraps page text in delimiter tags and sends system prompt instructing plain-text answers grounded only in the page, streaming response tokens (`text/event-stream`).
- **Coding Agent Control Flow:**
  1. External tool connects to local pipe (`agent.sock` -> Named Pipe on Windows).
  2. Host inspects peer PID/executable signature and prompts user with `AgentQuestion` (unless pre-approved & within 30-day/7-day TTL).
  3. Agent can call `list_tabs`, `open_tab`, `read_page`, `wait_for`, click/focus/set/submit/scroll/press keys **only** on agent-owned tabs (`http`/`https` only; never Private tabs, Settings, `file://`, password fields `__searchSecrets`, or `<input type="file">`).
  4. Rate-limited via token bucket (`AgentPace`); user can disconnect instantly via `AgentBar` `Stop` or `Ctrl+Alt+.` (`file.stopAgent`).

### 2.9 Passwords, Forms & Autofill (`Vault`, `Forms`, `Passkeys`)
- **Detection:** Isolated-world `Forms` script detects username/email + password pairs (including shadow DOM and single-step login flows like Google/Okta/Microsoft, and 4–8 box OTP fields). Never offers saved credentials on `new-password` signup forms or `search`/checkout/coupon fields.
- **Auth & Fill:** Optional biometric/Windows Hello gate (`passwords.fill.prove` with 60s cache cleared on lock/sleep). Filling dispatches native `input` + `change` events via `HTMLInputElement.prototype` value setter so React/Vue/Angular forms pick up values, and flashes filled fields briefly.
- **Save Prompt:** Only triggers on actual user-typed/pasted password inputs (`touched` WeakSet) when form submits/navigates; never triggers on masked API keys rendered in dashboards.

### 2.10 Downloads & Screenshots (`Fetches`, `Loot`, `Screenshots`)
- Tracks active downloads (`downloading`, `pausing`, `paused`, `resuming`, `failed`, `stalled` detection), optionally launches flight arc animation (`DownloadFlightLayer`) into footer button, displays floating popover (`DownloadsFloat`) or docked panel (`DownloadsPanel`), allows dragging completed files out onto web pages/Explorer, and optionally watches the OS Screenshots folder to surface newly captured screenshots at the top of Downloads.

### 2.11 Settings (`SettingsPanel`)
- 12 categories (`General`, `Appearance`, `Themes`, `Tabs`, `Browsing`, `Spaces`, `Passwords`, `Privacy`, `AI`, `Extensions`, `Keyboard`, `About`), live-searchable (`Ctrl+F`) via keyword index (`SettingsItem.words` + `title` + `detail`), immediately persisting changes and propagating reactively across all open windows.
