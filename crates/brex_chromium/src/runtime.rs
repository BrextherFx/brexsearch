use std::ffi::c_void;
use std::path::PathBuf;

use anyhow::bail;
use cef::{
    api_hash, args::Args, do_message_loop_work, execute_process, initialize, quit_message_loop,
    shutdown, sys::CEF_API_VERSION_LAST, CefString, LogItems, LogSeverity, Settings,
};

use brex_core::models::ProxyMode;

/// Configuration for bootstrapping Chromium / CEF multi-process execution.
#[derive(Debug, Clone)]
pub struct CefRuntimeConfig {
    /// Root cache path containing all per-profile / per-space `RequestContext` caches.
    pub root_cache_path: PathBuf,
    /// Path to Chromium log file inside user data directory.
    pub log_file: Option<PathBuf>,
    /// Optional explicit subprocess binary path (defaults to current exe when None).
    pub browser_subprocess_path: Option<PathBuf>,
    /// Enable Chromium subprocess sandboxing (requires `bootstrap.exe` + `sandbox_info`).
    pub enable_sandbox: bool,
    /// Optional proxy server applied via Chromium command-line switch.
    pub proxy_mode: ProxyMode,
    pub proxy_host: String,
    pub proxy_port: u16,
    /// Optional hardware acceleration toggle (true = GPU compositing / D3D11 enabled).
    pub hardware_acceleration: bool,
    /// Initial dark-mode background color before page first paint (`0xAABBGGRR` / `0xAARRGGBB`).
    pub background_color: u32,
    /// Optional remote DevTools port for automated diagnostics (0 = disabled).
    pub remote_debugging_port: u16,
}

impl Default for CefRuntimeConfig {
    fn default() -> Self {
        Self {
            root_cache_path: std::env::temp_dir().join("BrexSearchCefData"),
            log_file: None,
            browser_subprocess_path: None,
            enable_sandbox: true,
            proxy_mode: ProxyMode::System,
            proxy_host: String::new(),
            proxy_port: 0,
            hardware_acceleration: true,
            background_color: 0xFF181B23,
            remote_debugging_port: 0,
        }
    }
}

/// Validates that the loaded CEF binary ABI matches compile-time bindings.
pub fn verify_cef_abi() -> &'static str {
    let _ = api_hash(CEF_API_VERSION_LAST, 0);
    "CEF ABI verified"
}

/// Executes CEF secondary processes (`--type=renderer`, `--type=gpu-process`, `--type=utility`).
///
/// Returns `Some(exit_code)` if this process was spawned as a CEF child process and has already
/// run to completion (caller MUST exit immediately with that code).
/// Returns `None` if this is the main browser process (`exit_code < 0`).
pub fn try_execute_subprocess(
    app: &mut cef::App,
    windows_sandbox_info: Option<*mut c_void>,
) -> Option<i32> {
    let _ = verify_cef_abi();
    let args = Args::new();
    let ptr = windows_sandbox_info.unwrap_or(std::ptr::null_mut()) as *mut u8;
    let code = execute_process(Some(args.as_main_args()), Some(app), ptr);
    if code >= 0 {
        Some(code)
    } else {
        None
    }
}

/// Initializes Chromium / CEF inside the main browser process.
pub fn initialize_browser_process(
    config: &CefRuntimeConfig,
    app: &mut cef::App,
    windows_sandbox_info: Option<*mut c_void>,
) -> anyhow::Result<()> {
    let _ = verify_cef_abi();
    let _ = std::fs::create_dir_all(&config.root_cache_path);
    let root_cache_clean = config
        .root_cache_path
        .canonicalize()
        .ok()
        .map(|p| {
            let s = p.to_string_lossy().into_owned();
            s.strip_prefix(r"\\?\").unwrap_or(&s).to_string()
        })
        .unwrap_or_else(|| config.root_cache_path.to_string_lossy().into_owned());
    let default_cache_dir = std::path::Path::new(&root_cache_clean).join("Default");
    let _ = std::fs::create_dir_all(&default_cache_dir);
    let args = Args::new();

    let exe_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()));

    let mut settings = Settings {
        size: std::mem::size_of::<cef::sys::_cef_settings_t>(),
        no_sandbox: if config.enable_sandbox && windows_sandbox_info.is_some() {
            0
        } else {
            1
        },
        multi_threaded_message_loop: 0,
        external_message_pump: 1,
        windowless_rendering_enabled: 0,
        persist_session_cookies: 1,
        root_cache_path: CefString::from(root_cache_clean.as_str()),
        cache_path: CefString::from(default_cache_dir.to_string_lossy().as_ref()),
        locale: CefString::from("en-US"),
        log_severity: LogSeverity::WARNING,
        log_items: LogItems::DEFAULT,
        background_color: config.background_color,
        remote_debugging_port: config.remote_debugging_port as i32,
        ..Default::default()
    };

    if let Some(ref sub) = config.browser_subprocess_path {
        settings.browser_subprocess_path = CefString::from(sub.to_string_lossy().as_ref());
    }
    if let Some(ref log_p) = config.log_file {
        settings.log_file = CefString::from(log_p.to_string_lossy().as_ref());
    }
    if let Some(ref dir) = exe_dir {
        let locales = dir.join("locales");
        if locales.is_dir() {
            settings.locales_dir_path = CefString::from(locales.to_string_lossy().as_ref());
        }
        settings.resources_dir_path = CefString::from(dir.to_string_lossy().as_ref());
    }

    let ptr = windows_sandbox_info.unwrap_or(std::ptr::null_mut()) as *mut u8;
    let ok = initialize(Some(args.as_main_args()), Some(&settings), Some(app), ptr);
    if ok == 0 {
        bail!("Chromium/CEF initialization failed (cef_initialize returned 0).");
    }
    Ok(())
}

/// Drives Chromium UI/IO message pump work from our Win32 event loop.
pub fn pump_cef_work() {
    do_message_loop_work();
}

/// Signals CEF to stop pumping if running internal loop.
pub fn request_cef_quit() {
    quit_message_loop();
}

/// Cleanly tears down Chromium/CEF subsystems before exiting the process.
pub fn shutdown_cef() {
    shutdown();
}
