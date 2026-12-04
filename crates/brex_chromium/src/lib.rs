//! Isolated Chromium Embedded Framework (CEF) browser engine integration for BrexSearch 2.0.
//!
//! Encapsulates CEF multi-process execution, `brex://` custom scheme serving,
//! isolated per-profile/per-space `RequestContext` creation, hardware GPU rendering,
//! Shield tracker request blocking, and Win32 child `HWND` embedding.

pub mod app;
pub mod client;
pub mod host;
pub mod runtime;
pub mod scheme;

pub use app::{AppBridgeConfig, BrexCefApp, BREX_SHELL_ORIGIN};
pub use client::{BrowserRole, BrexCefClient, SecurityPolicySnapshot, SharedClientState};
pub use host::ChromiumHost;
pub use runtime::{
    initialize_browser_process, pump_cef_work, request_cef_quit, shutdown_cef,
    try_execute_subprocess, verify_cef_abi, CefRuntimeConfig,
};
pub use scheme::{DefaultShellAssets, SharedAssetRegistry, ShellAsset, ShellAssetProvider};

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Arc;

    #[test]
    fn default_shell_assets_serve_index_html() {
        let reg = SharedAssetRegistry::new(Arc::new(DefaultShellAssets));
        let asset = reg.load("brex://app/index.html");
        assert_eq!(asset.status_code, 200);
        assert!(String::from_utf8_lossy(&asset.bytes).contains("Chromium Embedded Framework"));

        let missing = reg.load("brex://app/does-not-exist.js");
        assert_eq!(missing.status_code, 404);
    }
}
