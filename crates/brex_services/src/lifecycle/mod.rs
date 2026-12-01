use brex_core::models::{AppSettings, SleepPace, TabItem, TabLife};
use chrono::{DateTime, Duration, Utc};
use serde_json::Value;
use sha2::{Digest, Sha256};
use url::Url;
use uuid::Uuid;

pub struct TabLifecyclePolicy;

impl TabLifecyclePolicy {
    pub fn get_sleep_threshold(pace: SleepPace, is_on_battery: bool) -> Option<Duration> {
        match pace {
            SleepPace::Never => None,
            SleepPace::Later => Some(Duration::hours(2)),
            SleepPace::Normal => Some(if is_on_battery {
                Duration::minutes(15)
            } else {
                Duration::minutes(30)
            }),
            SleepPace::Sooner => Some(Duration::minutes(10)),
        }
    }

    pub fn get_archive_threshold(life: TabLife) -> Option<Duration> {
        match life {
            TabLife::Never => None,
            TabLife::HalfDay => Some(Duration::hours(12)),
            TabLife::Day => Some(Duration::hours(24)),
            TabLife::Week => Some(Duration::days(7)),
            TabLife::Month => Some(Duration::days(30)),
        }
    }

    pub fn can_sleep(tab: &TabItem, active_tab_id: Option<Uuid>, settings: &AppSettings) -> bool {
        if !settings.sleep_idle_tabs {
            return false;
        }
        if Some(tab.id) == active_tab_id
            || tab.is_sleeping
            || tab.is_pinned
            || tab.is_playing_audio
            || tab.keep_awake
            || tab.has_unsaved_draft
            || tab.is_agent_owned
        {
            return false;
        }
        if tab.url.to_ascii_lowercase().starts_with("search://") {
            return false;
        }
        if let Ok(u) = Url::parse(&tab.url) {
            if let Some(h) = u.host_str() {
                if settings
                    .keep_awake_sites
                    .iter()
                    .any(|s| s.eq_ignore_ascii_case(h))
                {
                    return false;
                }
            }
        }
        true
    }

    pub fn can_auto_archive(
        tab: &TabItem,
        active_tab_id: Option<Uuid>,
        settings: &AppSettings,
    ) -> bool {
        if Some(tab.id) == active_tab_id
            || tab.is_pinned
            || tab.group_id.is_some()
            || tab
                .custom_name
                .as_deref()
                .map(|s| !s.trim().is_empty())
                .unwrap_or(false)
            || tab.is_private
            || tab.is_playing_audio
            || tab.keep_awake
            || tab.has_unsaved_draft
            || tab.is_agent_owned
        {
            return false;
        }
        if tab.url.to_ascii_lowercase().starts_with("search://") {
            return false;
        }
        if let Ok(u) = Url::parse(&tab.url) {
            if let Some(h) = u.host_str() {
                if settings
                    .keep_awake_sites
                    .iter()
                    .any(|s| s.eq_ignore_ascii_case(h))
                {
                    return false;
                }
            }
        }
        true
    }

    pub fn find_tabs_to_sleep(
        tabs: &[TabItem],
        active_tab_id: Option<Uuid>,
        settings: &AppSettings,
        is_on_battery: bool,
        now_utc: DateTime<Utc>,
    ) -> Vec<Uuid> {
        let Some(thresh) = Self::get_sleep_threshold(settings.sleep_pace, is_on_battery) else {
            return Vec::new();
        };
        tabs.iter()
            .filter(|t| Self::can_sleep(t, active_tab_id, settings) && (now_utc - t.last_active_utc) >= thresh)
            .map(|t| t.id)
            .collect()
    }

    pub fn find_tabs_to_archive(
        tabs: &[TabItem],
        active_tab_id: Option<Uuid>,
        settings: &AppSettings,
        now_utc: DateTime<Utc>,
    ) -> Vec<Uuid> {
        let Some(thresh) = Self::get_archive_threshold(settings.auto_close_tabs_after) else {
            return Vec::new();
        };
        tabs.iter()
            .filter(|t| {
                Self::can_auto_archive(t, active_tab_id, settings)
                    && (now_utc - t.last_active_utc) >= thresh
            })
            .map(|t| t.id)
            .collect()
    }
}

#[derive(Debug, Clone)]
pub struct AppReleaseInfo {
    pub version: String,
    pub build: String,
    pub download_url: Option<String>,
    pub sha256: Option<String>,
    pub notes: Option<String>,
}

pub struct UpdateChecker {
    http: reqwest::Client,
}

impl Default for UpdateChecker {
    fn default() -> Self {
        Self::new()
    }
}

impl UpdateChecker {
    pub const DEFAULT_APPCAST_URL: &'static str = "https://officecommun.com/search/appcast.json";

    pub fn new() -> Self {
        let http = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(10))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());
        Self { http }
    }

    pub fn sha256_hex(bytes: &[u8]) -> String {
        let mut hasher = Sha256::new();
        hasher.update(bytes);
        hasher
            .finalize()
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect()
    }

    pub async fn check_for_update(
        &self,
        current_version: &str,
        appcast_url: Option<&str>,
    ) -> Option<AppReleaseInfo> {
        let url = appcast_url.unwrap_or(Self::DEFAULT_APPCAST_URL);
        let doc = self.http.get(url).send().await.ok()?.json::<Value>().await.ok()?;
        let ver = doc.get("version").and_then(|v| v.as_str())?;
        if Self::compare_versions(ver, current_version) > 0 {
            Some(AppReleaseInfo {
                version: ver.to_string(),
                build: doc
                    .get("build")
                    .and_then(|b| b.as_str())
                    .unwrap_or("")
                    .to_string(),
                download_url: doc
                    .get("archive")
                    .and_then(|a| a.as_str())
                    .map(str::to_string),
                sha256: doc
                    .get("sha256")
                    .and_then(|s| s.as_str())
                    .map(str::to_string),
                notes: doc
                    .get("notes")
                    .and_then(|n| n.as_str())
                    .map(str::to_string),
            })
        } else {
            None
        }
    }

    pub fn compare_versions(a: &str, b: &str) -> i32 {
        let parse = |s: &str| -> Vec<u32> {
            s.trim_start_matches('v')
                .split('.')
                .map(|p| p.parse::<u32>().unwrap_or(0))
                .collect()
        };
        let va = parse(a);
        let vb = parse(b);
        let len = va.len().max(vb.len());
        for i in 0..len {
            let x = *va.get(i).unwrap_or(&0);
            let y = *vb.get(i).unwrap_or(&0);
            if x > y {
                return 1;
            }
            if x < y {
                return -1;
            }
        }
        0
    }
}
