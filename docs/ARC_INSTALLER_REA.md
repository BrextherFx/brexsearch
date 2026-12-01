# ArcInstaller.exe Reverse Engineering Report (Static REA Analysis)

**Target Binary:** `C:\Users\thril\Desktop\Search\ArcInstaller.exe`  
**Analysis Method:** Pure static PE/CLR binary and IL metadata inspection via REA MCP (`inspect_pe_certificates`, `inspect_pe_imports`, `inspect_pe_resources`, `inspect_managed_artifact`, `inspect_managed_members`, `inspect_analysis_view`) and read-only embedded `.resources` / CIL operand inspection — **zero execution**.  
**SHA-256:** `971bc17eae07151311a9ef3fab3c9bb67cdbeb4702ceb6eb0285b4d0b9a10b16`  
**Size:** `2,002,840` bytes (`pe32`, `x86` / `anycpu`, `.NETFramework,Version=v4.8.1`)  
**Assembly Identity:** `ArcInstaller` `v1.20.0.0`, `MVID: 38c24c15-0c13-4b1c-bbe2-aa1dc4e58514`  
**Code Signing:** EV Authenticode signed (`THE BROWSER COMPANY OF NEW YORK INC.`, `GlobalSign GCC R45 EV CodeSigning CA 2020`, `imphash: f34d5f2d4577ed6d9ceec516c1f5a744`)

---

## 1. Architecture & Technology Stack

1. **Managed CLR Host (`mscoree.dll!_CorExeMain`):**
   - `137` TypeDefs, `489` Fields, `547` MethodDefs, `28` AssemblyRefs, `29` embedded ManifestResources (`1,822,528` bytes total).
   - Uses `Costura.Fody` (`ArcInstaller_ProcessedByFody`, `Costura.AssemblyLoader`) to package `22` compressed assemblies inside a single portable installer executable (`FluentWPF`, `Sentry 4.2.1.0`, `LaunchDarkly.ClientSdk 5.2.0.0`, `System.Text.Json`, `System.Memory`, etc.).
2. **Hybrid WPF + UWP XAML Islands UI Architecture:**
   - **Window Shell (`ArcInstaller.MainWindow`, `app.baml`, `mainwindow.baml`):** WPF `FluentWPF 0.10.2.0` (`SourceChord.FluentWPF`) with `WindowChrome.CaptionHeight = 32.0`, `ResizeMode = CanMinimize`, `Title = "Arc Setup"`, custom titlebar template controls (`btnCloseButton`, `btnMinimizeButton`, `btnMaximizeButton`, `captionGrid`), and `DwmSetWindowAttribute` (`Windows.Win32.PInvoke`) integration.
   - **Content Surface (`ArcInstaller.InstallerView` hosted inside `ArcInstaller.InstallerViewHost`):** Uses `Microsoft.Toolkit.Wpf.UI.XamlHost` + `Windows.UI.Xaml.Hosting.WindowsXamlManager` + `Windows.UI.Xaml.Media.ThemeShadow` + WinRT `ContentDialog` with explicit `RequestedTheme` control.
3. **Distribution & Windows Lifecycle (`Program`, `Installer`, `SilentInstaller`, `AppInstaller`, `DesktopShortcut`, `DeviceHelpers`):**
   - Per-user MSIX/AppInstaller deployment model (`https://releases.arc.net/windows`, `TheBrowserCompany.Arc`, `Arc.appinstaller` / `Arc.arm64.appinstaller`, `AppxSvc` check) — requires no UAC prompt under standard user context.
   - Architecture & OS version detection via `IsWow64Process2` and Windows build number gates (`DeviceHelpers.IsCurrentOSAtLeastWindows10Build`, `IsWindows11OrGreater`, `WindowsCodeNames`).
   - File-lock-free self-relocation (`--copy-to-new-location` to `%TEMP%\ArcInstall_*`), silent automation flags (`--silent`, `--console`), running-process conflict detection (`IsArcRunning` -> `ArcInUseDialog`), and desktop shortcut creation via `WshShell` (`IWshShortcut`, `Ctrl+Shift+A` hotkey).

---

## 2. Extracted UI Design Tokens & Behaviour (IL-Verified)

| Component / Class | Property / Pattern Verified in IL | Exact Value / Behaviour |
|---|---|---|
| `InstallerView..ctor` | Canvas Background | `Colors.GhostWhite` (`#F8F8FF`) |
| `InstallerView..ctor` | Stack Layout | Vertical `StackPanel`, `Spacing = 10.0` (`10px`) |
| `InstallerView..ctor` | App Mark Squircle Card | `Border` `128x128`, `CornerRadius = 20.0`, `BorderThickness = 1.0`, `BorderBrush = LightGray`, `Margin = (0, 60, 0, 20)`, `Translation = (0, 0, 24)` (`ThemeShadow`) |
| `InstallerView..ctor` | Headline `TextBlock` | `FontWeight = Bold`, `FontSize = 24.0`, `Foreground = Black`, `"Time for a new internet!"` |
| `InstallerView..ctor` | Status Micro-Copy `TextBlock` | `FontSize = 18.0`, `Margin = (10, 0, 10, 20)`, `Foreground = Black`, `TextWrapping = Wrap` |
| `DownloadProgressBar..ctor` | Dual-Layer Pill Progress Bar | Width `256.0`; `baselineRectangle`: `Height = 2.0`, `CornerRadius = 2.0`, `LightGray`; `statusRectangle`: `Height = 4.0`, `MaxWidth = 256.0`, `CornerRadius = 2.0`, `HorizontalAlignment = Left`, width `= (value / 100.0) * 256.0` |
| `ContentDialogs..cctor` | Modal & Button Geometry | `ContentDialogCornerRadius = 10.0`, `ButtonCornerRadius = 4.0`, `SecondaryColor = LightGray` |
| `MainWindow.OnApplyTemplate` | Custom Window Chrome | `WindowChrome.CaptionHeight = 32.0`, templated `btnCloseButton`, `btnMinimizeButton`, `btnMaximizeButton`, `captionGrid` |
| `InstallerView` / `#US` | Friendly Human Progress Copy | `"Alright, here we go!"`, `"Preparing your new browser!"`, `"Tailoring your experience"`, `"Optimizing settings"`, `"Loading key features"`, `"Fine-tuning for speed"`, `"Adding final ingredients"`, `"Picking up where we left off..."` |
| `HResults` / `#US` | Human Error & Confirm Copy | `NO_INTERNET` (`"Uh-oh! We can't reach the internet. Can you check your connection and try again?"`), `NO_SPACE` (`"Yikes! It looks like you’re out of storage. Can you make some space for Arc?"`), `RequestCancelDialog` (`"Sure you want to cancel?"`, `"Nevermind"`, `"Cancel Download"`), `"Try Again"`, `"Report Problem"` |

---

## 3. Concrete Improvements Derived for BrexSearch

1. **Signature `DownloadProgressBar` Visual Motif (`2px` Baseline + `4px` Rounded Accent Pill):**
   - Applied directly to BrexSearch's stage navigation loading bar (`#stage-loading-bar`), Downloads popover (`renderDownloadsModal`), Downloads page (`renderDownloadsPage`), and Welcome onboarding indicator.
2. **ArcInstaller-Inspired Welcome / Onboarding & GhostWhite Light Palette:**
   - Upgraded `renderWelcomeModal` with an elevated `20px`-radius squircle mark card (`z`-elevation shadow), `10px` structured spacing, bold headline (`"Time for a calmer web."`), rotating status micro-copy pill, integrated **Midnight Dark** vs **GhostWhite Studio (`#F8F8FF`)** look switcher, and crisp `6px` / `4px` ContentDialog-inspired button geometry (`#D3D3D3` neutral border/secondary accents in Light mode).
3. **Friendly Human Error Pages & Native WebView2 Runtime Guard:**
   - Added Win32 WebView2 runtime check (`Check / Friendly MessageBox` if Evergreen runtime is absent or initialization fails instead of hanging on a blank black window).
   - Added real `NavigationStarting` / `NavigationCompleted` `IsSuccess` + `WebErrorStatus` tracking in `webview/mod.rs` and `TabItem`, surfacing clean conversational error recovery cards (`"Uh-oh! We can't reach that page..."` + `"Try Again"`) inside `#stage-slot` whenever navigation fails!
4. **Pure Per-User Silent Setup Reliability (`installer/BrexSearchSetup.iss`):**
   - Aligned with Arc's non-admin per-user deployment model: removed `PrivilegesRequiredOverridesAllowed=dialog` and set `PrivilegesRequired=lowest` + `UsePreviousPrivileges=no` + `CloseApplications=yes` so silent `/VERYSILENT` install/upgrade/uninstall never aborts with `ExitCode = 1` when an older HKLM key exists on the machine.
