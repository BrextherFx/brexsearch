# Build, Bundling & Installer Guide

This guide covers building, running, testing, and packaging **BrexSearch 2.0** cleanly on Windows x64 (`x86_64-pc-windows-msvc`).

## Prerequisites

- **Rust Toolchain:** `rustc 1.100.0` (verified on `x86_64-pc-windows-msvc`).
- **MSVC & Windows SDK:** Visual Studio Build Tools (`14.51+`) + Windows 10/11 SDK (`rc.exe`, `signtool.exe`).
- **Build Tools:** `cmake` (`3.27+`) and `ninja` (used by `cef-dll-sys`).
- **Node.js & npm:** `node v24+`, `npm 11+` (for Vite React + TypeScript build).
- **Inno Setup 6:** Installed at `%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe` for `.exe` installer packaging.

## 1. Fetch Verified CEF Runtime

Run inside `BrexSearch\`:

```powershell
.\scripts\fetch-cef.ps1
```

Downloads CEF `158.0.6+g23f1736+chromium-158.0.8127.89_windows64_minimal` into `third_party/cef/` (pointed to relatively by `.cargo/config.toml` via `CEF_PATH = "third_party/cef"`). Always execute `cargo` commands from inside `BrexSearch\` so Cargo picks up `.cargo/config.toml`.

## 2. Build Frontend UI (`frontend/`)

```powershell
Set-Location BrexSearch\frontend
npm install
npm run build
```

Generates `frontend/dist/{index.html,assets/app.js,assets/index.css}`, automatically embedded into `BrexSearch.dll` during `crates/brex_app/build.rs`.

## 3. Build & Run Locally (Debug or Release)

```powershell
Set-Location BrexSearch
cargo build -p brex_app
.\target\debug\BrexSearch.exe https://example.com
```

`crates/brex_app/build.rs` automatically walks `OUT_DIR` up to `target\<profile>\` and stages `third_party\cef\bootstrap.exe` as `BrexSearch.exe`, `app.manifest` as `BrexSearch.exe.manifest`, `Search.ico` + `VERSIONINFO` resources on `BrexSearch.dll`, and all required Chromium runtime binaries (`libcef.dll`, `chrome_elf.dll`, `icudtl.dat`, `v8_context_snapshot.bin`, `*.pak`, D3D/Vulkan libraries, and `locales\*.pak`).

## 4. Full Release Packaging & Installer

```powershell
Set-Location BrexSearch
.\scripts\build-release.ps1
```

Verified outputs generated in `BrexSearch/dist/` for `2.0.0`:
- `dist/BrexSearchSetup-2.0.0-win-x64.exe` (`179,288,544` bytes, Inno Setup LZMA2 installer, per-user AppData install, URL & `.html`/`.htm`/`.pdf` protocol registration)
- `dist/BrexSearch-2.0.0-win-x64-portable.zip` (`198,898,294` bytes, standalone CEF portable archive)
- `dist/CHECKSUMS.txt` (SHA-256 digests)

`scripts/build-release.ps1` optionally invokes `signtool.exe` when `BREXSEARCH_PFX_PATH` or `BREXSEARCH_CERT_THUMBPRINT` is set and scans final executables with Windows Defender (`MpCmdRun.exe`).
