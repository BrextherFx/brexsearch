# Testing & Verification

Every phase of the BrexSearch 2.0 Chromium migration is verified with automated Rust unit/integration suites, strict TypeScript typechecking/Vite compilation, sandboxed CEF smoke execution, and security scanning.

## Automated Workspace Test Results

Observed on `BrexSearch` v2.0.0 via `cargo test --workspace` (**38 passed, 0 failed**):

| Crate | Scope Covered | Result |
| --- | --- | --- |
| `brex_app` | Page message sandbox vs. privileged shell isolation, media pill controls, AI key camelCase config, split search & horizon settings, navigation/pin/archive, space & Arc preset roundtrip, profile create/switch/delete, workspace nesting/meetings/decks | **8 / 8 passed** |
| `brex_browser` | Channel engine wake callbacks, storage key isolation (`profile`, `space`, `private`) | **2 / 2 passed** |
| `brex_chromium` | Embedded `brex://app/` fallback & MIME resolution | **1 / 1 passed** |
| `brex_core` | OKLab roundtrips & adaptive wash levels, Shield tracker blocking, click-tracker stripping, HTTPS-First & mailto classification, fuzzy Omnibox ranker, bookmarks/CSV/RSS/CRX3/mozlz4 parsers, prompt-injection detection | **7 / 7 passed** |
| `brex_data` | Chromium/Arc importer, TabItem backwards compatibility, Vault DPAPI roundtrip, SQLite schema migration + legacy JSON auto-migration + backup/restore | **4 / 4 passed** |
| `brex_downloads` | Path traversal / reserved Windows char filename sanitization (`a:b*c\|d.pdf`), collision-free filename numbering | **2 / 2 passed** |
| `brex_extensions` | MV3 extension active host matching & private-browsing permission gating | **1 / 1 passed** |
| `brex_ipc` | `PageBridgeMessage` enum parsing & >32 KiB payload rejection | **2 / 2 passed** |
| `brex_profiles` | Isolated storage keys across profiles & incognito mode | **1 / 1 passed** |
| `brex_security` | Per-origin permission resolution (`Allow` / `Block` / `Ask`) | **1 / 1 passed** |
| `brex_services` | AI SSE streaming parsers, tab lifecycle sleep/archive policy, extension/search suggestions, folder sync merge, Translation language resolution & empty input safety | **5 / 5 passed** |
| `brex_sync` | Local sync service initialization | **1 / 1 passed** |
| `brex_win` | Global hotkey parsing, power state & HKCU registration helpers, DPAPI roundtrip & injected script assets, single-instance named pipe argument forwarding | **3 / 3 passed** |

## Frontend Verification

Executed cleanly via `npm run build` (`tsc -b && vite build`):
- Zero TypeScript errors under `"strict": true` (`noUnusedLocals`, `noUnusedParameters`).
- Output verified: `dist/index.html` (`0.60 kB`), `dist/assets/index.css` (`27.02 kB`), `dist/assets/app.js` (`370.16 kB`, `1624 modules transformed`).

## Live Chromium Smoke & Release Scan Verification

- **Sandboxed Release Binary Test:** Executed `.\publish\win-x64\BrexSearch.exe --smoke-timeout-ms=7000 https://example.com` -> exited cleanly (`RELEASE_EXITED=True`, `RELEASE_EXIT_CODE=0`), booted Chromium multi-process sandbox via `bootstrap.exe`, loaded React `brex://app/` shell and live HTTPS content cleanly without panics or crash logs.
- **Standalone CEF Example Smoke Test:** Executed `target\debug\examples\cef_smoke.exe --smoke-timeout-ms=5000 --url=https://example.com` -> confirmed `SMOKE_NAV_DONE url=https://example.com/ status=200` and clean exit `0`.
- **Installer & Defender Verification:** Built `BrexSearchSetup-2.0.0-win-x64.exe` and `BrexSearch-2.0.0-win-x64-portable.zip`; Windows Defender offline CLI scan (`MpCmdRun.exe -Scan -ScanType 3`) reported **0 threats** on both `BrexSearch.exe` and `BrexSearchSetup-2.0.0-win-x64.exe`.
