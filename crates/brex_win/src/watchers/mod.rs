use std::path::PathBuf;
use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};

pub struct PowerSessionMonitor;

impl PowerSessionMonitor {
    pub fn is_on_battery() -> bool {
        let mut status = SYSTEM_POWER_STATUS::default();
        if unsafe { GetSystemPowerStatus(&mut status) }.is_ok() {
            status.ACLineStatus == 0
        } else {
            false
        }
    }
}

pub struct ScreenshotFolderWatcher {
    watcher: Option<RecommendedWatcher>,
}

impl Default for ScreenshotFolderWatcher {
    fn default() -> Self {
        Self::new()
    }
}

impl ScreenshotFolderWatcher {
    pub fn new() -> Self {
        Self { watcher: None }
    }

    pub fn default_screenshots_folder() -> PathBuf {
        let profile = std::env::var("USERPROFILE").unwrap_or_else(|_| ".".to_string());
        PathBuf::from(profile).join("Pictures").join("Screenshots")
    }

    pub fn configure<F>(&mut self, enabled: bool, on_screenshot: F)
    where
        F: Fn(PathBuf) + Send + Sync + 'static,
    {
        self.watcher = None;
        if !enabled {
            return;
        }
        let folder = Self::default_screenshots_folder();
        if !folder.is_dir() {
            return;
        }
        let Ok(mut w) = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
            if let Ok(ev) = res {
                if matches!(ev.kind, notify::EventKind::Create(_) | notify::EventKind::Modify(_)) {
                    for p in ev.paths {
                        let ext = p
                            .extension()
                            .and_then(|e| e.to_str())
                            .unwrap_or("")
                            .to_ascii_lowercase();
                        if ext == "png" || ext == "jpg" || ext == "jpeg" {
                            on_screenshot(p);
                        }
                    }
                }
            }
        }) else {
            return;
        };
        if w.watch(&folder, RecursiveMode::NonRecursive).is_ok() {
            self.watcher = Some(w);
        }
    }
}
