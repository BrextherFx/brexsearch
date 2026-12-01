# BrexSearch Installation & Usage Guide (v1.0.22)

## Option 1: Windows Installer (`BrexSearchSetup-1.0.22-win-x64.exe`)
1. Run `dist\BrexSearchSetup-1.0.22-win-x64.exe`.
2. Installs per-user cleanly into `%LocalAppData%\Programs\BrexSearch` without requiring Administrator UAC elevation.
3. Creates Start Menu entry, optional Desktop icon, and registers `BrexSearch` (`http`/`https`/`mailto`/`.html`/`.htm`) in Windows **Default Apps**.
4. For automated deployment, silent install/uninstall are supported:
   - Install: `BrexSearchSetup-1.0.22-win-x64.exe /VERYSILENT /NORESTART`
   - Uninstall: `%LocalAppData%\Programs\BrexSearch\unins000.exe /VERYSILENT`

## Option 2: Portable Edition (`BrexSearch-1.0.22-win-x64-portable.zip`)
1. Extract `BrexSearch.exe` to any folder and double-click to launch.
2. Profile, Spaces, Settings, Bookmarks, History, Favicons SQLite cache, and DPAPI encrypted Credential Vault are stored in `%LocalAppData%\BrexSearch\`.

## Essential Keyboard Shortcuts
| Shortcut | Action |
|---|---|
| `Ctrl+L` | Open Frosted Omnibox / Switch Tabs / Search Engine Prefixes (`gh `, `yt `, `wiki `, etc.) |
| `Ctrl+K` | Visual Tab Switcher |
| `Ctrl+T` / `Ctrl+Shift+N` | New Tab / New Private Tab |
| `Ctrl+W` / `Ctrl+Shift+T` | Close Tab / Reopen Closed Tab |
| `Ctrl+S` | Fold / Reveal Sidebar |
| `Ctrl+Alt+N` | Split Current Page horizontally (up to 4 panes) |
| `Ctrl+Alt+S` / `Ctrl+Shift+A` | Toggle Side Panel / AI Assistant |
| `Ctrl+F` | Find on Page |
| `Ctrl+Shift+D` | Toggle Dusk Darkening on active site |
| `Ctrl+Shift+P` | Float Video Picture-in-Picture |
| `Alt+Space` | Global Floating Launcher |
| `Ctrl+1..8` | Switch between Spaces |
| `Ctrl+,` | Settings (`search://settings`) |
| `F11` / `F12` | Toggle Fullscreen / Developer Tools |
