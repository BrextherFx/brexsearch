# BrexSearch Windows Compatibility & Feature Parity Report

## 1. Platform Support Matrix
| Requirement | Status / Target | Notes |
|---|---|---|
| **Windows 11 (x64, build 22000+)** | Verified & Supported | Full DWM Mica (`Frosted`) / Acrylic (`Liquid`), Rounded Corners (`DWMWCP_ROUND`), Dark Mode, WebView2 Evergreen preinstalled. |
| **Windows 10 (x64, 1809 / 19041+)** | Supported by Design | Direct Win32 `WS_OVERLAPPEDWINDOW`, `WM_NCCALCSIZE`, DWM Dark Mode, PerMonitorV2 DPI, Edge WebView2 Evergreen Runtime. Note: Win11 `DWMWA_SYSTEMBACKDROP_TYPE` (attr 38) safely degrades on Win10 without failing. |
| **.NET / WinUI 3 Dependency** | None Required | Zero WinAppSDK (`CoreMessagingXP.dll`) or .NET runtime required; single self-contained native Rust binary statically links `WebView2LoaderStatic.lib`. |
| **Hardware Biometrics (Windows Hello)** | Supported + Graceful Fallback | Queries `UserConsentVerifier::CheckAvailabilityAsync`; falls back cleanly with user notice if TPM/biometrics/PIN is unavailable. |

## 2. Observed macOS (`Search.app`) -> Windows Parity Notes
| Feature Area | Fidelity | Implementation Notes |
|---|---|---|
| Spaces, Profiles & OKLab Washes | High | Full 6 swatches + custom hex + 3 strength levels + isolated WebView2 `ICoreWebView2Environment10` profiles (`Space_<id>`). |
| Sidebar, Pin Squares, Live RSS Folders & Split View | High | Left/Right/Top/Icons layouts, resizable splitter, 3-col pins, RSS polling via `roxmltree`, up to 4-pane horizontal splits. |
| Shield Ad Blocker, Dusk, Veil, Site Styles & Video Keys | High | Implemented via WebView2 `WebResourceRequested`, `NavigationStarting`, and all 15 document-created JS injectors + Markdown auto-renderer. |
| Credential Vault, AI Assistant & Agent Pipe | High | Windows DPAPI + Windows Hello reveal, streaming multi-provider SSE (`AiClient`), Authenticode `WinVerifyTrust` Named Pipe (`\\.\pipe\SearchAgent`). |
| AppleScript (`Search.sdef`) | Replaced Natively | Mapped to Windows `SingleInstancePipe` (`\\.\pipe\BrexSearch_SingleInstance_<user>`) + `SearchAgent` JSON-line Named Pipe. |
| Local In-Process `llama.cpp` GGUF | Connect via Loopback | `AiClient` connects out of the box to local OpenAI-compatible servers (`Local`, `Ollama` `:11434`, `LM Studio` `:1234`); GGUF download constants preserved in `brex_services::ai`. |
