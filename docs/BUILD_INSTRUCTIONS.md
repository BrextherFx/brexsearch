# BrexSearch Build Instructions

## Prerequisites (Windows 10/11 x64)
1. **Rust Toolchain (`msvc`):** `rustc >= 1.85` / `cargo` targeting `x86_64-pc-windows-msvc` (tested on `rustc 1.100.0`).
2. **Visual Studio Build Tools / MSVC + Windows SDK (`10.0.22621+` or `10.0.26100.0`):** Provides `cl.exe`, `link.exe`, and `rc.exe` (`crates/brex_app/build.rs` locates `rc.exe` automatically under `C:\Program Files (x86)\Windows Kits\10\bin`).
3. **Edge WebView2 Runtime:** Present by default on Windows 11 and modern Windows 10 (build-time COM bindings use `webview2-com 0.39.1` with static `WebView2LoaderStatic.lib` — no extra SDK download required).
4. **Inno Setup 6 (`ISCC.exe`):** Optional, needed only to build `BrexSearchSetup-1.0.22-win-x64.exe` (tested with Inno Setup `6.7.3`).

## Step-by-Step Build Commands
From `BrexSearch\`:

```powershell
# 1. Run full automated unit & integration suite across all 5 crates
cargo test --workspace

# 2. Build optimized standalone native executable (~10.0 MB)
cargo build --release --workspace
```

The standalone executable is generated at:
`target\release\BrexSearch.exe`

## Packaging Release Artifacts
```powershell
# Build Inno Setup Installer
& "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe" "installer\BrexSearchSetup.iss"

# Create Portable ZIP & Checksums
Compress-Archive -Path "target\release\BrexSearch.exe","README.md" -DestinationPath "dist\BrexSearch-1.0.22-win-x64-portable.zip" -Force
```
