use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use brex_core::models::{
    AppSettings, AppWindowRecord, ArchivedTab, BookmarkNode, DownloadEntry, ExtensionInfo,
    HistoryVisit, KeywordShortcut, MeetingItem, PinFolder, PresentationDeck, Profile,
    ProfileDataSnapshot, SearchSite, SitePermissionRecord, SiteStyle, Space, SplitPreset,
    TabGroup, TabItem, TabSplit, UserContactCard, VeilRule,
};
use brex_core::search::OmniboxRanker;
use chrono::{Duration, Utc};
use uuid::Uuid;

use super::atomic::AtomicJsonStore;

pub struct ProfileDataManager {
    pub root_path: PathBuf,
}

impl ProfileDataManager {
    pub fn new(custom_root: Option<PathBuf>) -> Self {
        let root = custom_root.unwrap_or_else(|| {
            let local = std::env::var("LOCALAPPDATA")
                .map(PathBuf::from)
                .unwrap_or_else(|_| PathBuf::from("."));
            local.join("BrexSearch")
        });
        let _ = fs::create_dir_all(&root);
        let _ = fs::create_dir_all(root.join("Profiles"));
        let _ = fs::create_dir_all(root.join("Extensions"));
        Self { root_path: root }
    }

    pub fn settings_path(&self) -> PathBuf { self.root_path.join("settings.json") }
    pub fn profiles_path(&self) -> PathBuf { self.root_path.join("profiles.json") }
    pub fn shortcuts_path(&self) -> PathBuf { self.root_path.join("shortcuts.json") }
    pub fn search_sites_path(&self) -> PathBuf { self.root_path.join("search-sites.json") }
    pub fn keywords_path(&self) -> PathBuf { self.root_path.join("keywords.json") }
    pub fn extensions_path(&self) -> PathBuf { self.root_path.join("installed.json") }
    pub fn contact_card_path(&self) -> PathBuf { self.root_path.join("contact-card.json") }
    pub fn vault_path(&self) -> PathBuf { self.root_path.join("vault.dat") }
    pub fn favicons_db_path(&self) -> PathBuf { self.root_path.join("favicons.db") }
    pub fn extensions_dir(&self) -> PathBuf { self.root_path.join("Extensions") }

    pub fn get_profile_dir(&self, profile_id: Uuid) -> PathBuf {
        let dir = self.root_path.join("Profiles").join(profile_id.hyphenated().to_string());
        let _ = fs::create_dir_all(&dir);
        dir
    }

    pub fn get_webview_user_data_folder(&self, profile_id: Uuid, space: &Space) -> PathBuf {
        let base = self.get_profile_dir(profile_id).join("WebView2");
        if space.shares_sign_ins {
            base.join("Shared")
        } else {
            base.join(format!("Space_{}", space.id.simple()))
        }
    }

    pub fn load_settings(&self) -> AppSettings {
        AtomicJsonStore::load_or_default(&self.settings_path(), AppSettings::default)
    }

    pub fn save_settings(&self, settings: &AppSettings) {
        let _ = AtomicJsonStore::save(&self.settings_path(), settings);
    }

    pub fn load_profiles(&self) -> Vec<Profile> {
        let mut list: Vec<Profile> = AtomicJsonStore::load_or_default(&self.profiles_path(), Vec::new);
        if list.is_empty() {
            list.push(Profile::default());
            self.save_profiles(&list);
        }
        list
    }

    pub fn save_profiles(&self, profiles: &[Profile]) {
        let _ = AtomicJsonStore::save(&self.profiles_path(), &profiles);
    }

    pub fn load_shortcut_overrides(&self) -> HashMap<String, String> {
        AtomicJsonStore::load_or_default(&self.shortcuts_path(), HashMap::new)
    }

    pub fn save_shortcut_overrides(&self, overrides: &HashMap<String, String>) {
        let _ = AtomicJsonStore::save(&self.shortcuts_path(), overrides);
    }

    pub fn load_search_sites(&self) -> Vec<SearchSite> {
        AtomicJsonStore::load_or_default(&self.search_sites_path(), OmniboxRanker::default_search_sites)
    }

    pub fn save_search_sites(&self, sites: &[SearchSite]) {
        let _ = AtomicJsonStore::save(&self.search_sites_path(), &sites);
    }

    pub fn load_keywords(&self) -> Vec<KeywordShortcut> {
        AtomicJsonStore::load_or_default(&self.keywords_path(), Vec::new)
    }

    pub fn save_keywords(&self, keywords: &[KeywordShortcut]) {
        let _ = AtomicJsonStore::save(&self.keywords_path(), &keywords);
    }

    pub fn load_extensions(&self) -> Vec<ExtensionInfo> {
        AtomicJsonStore::load_or_default(&self.extensions_path(), Vec::new)
    }

    pub fn save_extensions(&self, exts: &[ExtensionInfo]) {
        let _ = AtomicJsonStore::save(&self.extensions_path(), &exts);
    }

    pub fn load_contact_card(&self) -> UserContactCard {
        AtomicJsonStore::load_or_default(&self.contact_card_path(), UserContactCard::default)
    }

    pub fn save_contact_card(&self, card: &UserContactCard) {
        let _ = AtomicJsonStore::save(&self.contact_card_path(), card);
    }

    pub fn load_profile_snapshot(&self, profile_id: Uuid) -> ProfileDataSnapshot {
        let dir = self.get_profile_dir(profile_id);
        let mut snap = ProfileDataSnapshot {
            spaces: AtomicJsonStore::load_or_default(&dir.join("spaces.json"), Vec::<Space>::new),
            tabs: AtomicJsonStore::load_or_default(&dir.join("session.json"), Vec::<TabItem>::new),
            tab_groups: AtomicJsonStore::load_or_default(&dir.join("groups.json"), Vec::<TabGroup>::new),
            splits: AtomicJsonStore::load_or_default(&dir.join("splits.json"), Vec::<TabSplit>::new),
            pin_folders: AtomicJsonStore::load_or_default(&dir.join("pin-folders.json"), Vec::<PinFolder>::new),
            bookmarks: AtomicJsonStore::load_or_default(&dir.join("bookmarks.json"), || BookmarkNode::folder("Bookmarks")),
            history: AtomicJsonStore::load_or_default(&dir.join("history.json"), Vec::<HistoryVisit>::new),
            archive: AtomicJsonStore::load_or_default(&dir.join("archive.json"), Vec::<ArchivedTab>::new),
            downloads: AtomicJsonStore::load_or_default(&dir.join("downloads.json"), Vec::<DownloadEntry>::new),
            veil_rules: AtomicJsonStore::load_or_default(&dir.join("hidden.json"), Vec::<VeilRule>::new),
            site_styles: AtomicJsonStore::load_or_default(&dir.join("styles.json"), Vec::<SiteStyle>::new),
            site_permissions: AtomicJsonStore::load_or_default(&dir.join("permissions.json"), Vec::<SitePermissionRecord>::new),
            windows: AtomicJsonStore::load_or_default(&dir.join("windows.json"), Vec::<AppWindowRecord>::new),
            meetings: AtomicJsonStore::load_or_default(&dir.join("meetings.json"), Vec::<MeetingItem>::new),
            split_presets: AtomicJsonStore::load_or_default(&dir.join("split-presets.json"), Vec::<SplitPreset>::new),
            decks: AtomicJsonStore::load_or_default(&dir.join("decks.json"), Vec::<PresentationDeck>::new),
        };

        if snap.spaces.is_empty() {
            snap.spaces.push(Space::new(profile_id, "Personal"));
        }

        let cutoff = Utc::now() - Duration::days(30);
        snap.archive.retain(|a| a.closed_utc >= cutoff);
        snap
    }

    pub fn save_profile_snapshot(&self, profile_id: Uuid, snap: &ProfileDataSnapshot) {
        let dir = self.get_profile_dir(profile_id);
        let non_private_tabs: Vec<&TabItem> = snap.tabs.iter().filter(|t| !t.is_private).collect();
        let _ = AtomicJsonStore::save(&dir.join("spaces.json"), &snap.spaces);
        let _ = AtomicJsonStore::save(&dir.join("session.json"), &non_private_tabs);
        let _ = AtomicJsonStore::save(&dir.join("groups.json"), &snap.tab_groups);
        let _ = AtomicJsonStore::save(&dir.join("splits.json"), &snap.splits);
        let _ = AtomicJsonStore::save(&dir.join("pin-folders.json"), &snap.pin_folders);
        let _ = AtomicJsonStore::save(&dir.join("bookmarks.json"), &snap.bookmarks);
        let _ = AtomicJsonStore::save(&dir.join("history.json"), &snap.history);
        let _ = AtomicJsonStore::save(&dir.join("archive.json"), &snap.archive);
        let _ = AtomicJsonStore::save(&dir.join("downloads.json"), &snap.downloads);
        let _ = AtomicJsonStore::save(&dir.join("hidden.json"), &snap.veil_rules);
        let _ = AtomicJsonStore::save(&dir.join("styles.json"), &snap.site_styles);
        let _ = AtomicJsonStore::save(&dir.join("permissions.json"), &snap.site_permissions);
        let _ = AtomicJsonStore::save(&dir.join("windows.json"), &snap.windows);
        let _ = AtomicJsonStore::save(&dir.join("meetings.json"), &snap.meetings);
        let _ = AtomicJsonStore::save(&dir.join("split-presets.json"), &snap.split_presets);
        let _ = AtomicJsonStore::save(&dir.join("decks.json"), &snap.decks);
    }

    pub fn delete_profile_data(&self, profile_id: Uuid) {
        let dir = self.root_path.join("Profiles").join(profile_id.hyphenated().to_string());
        if dir.exists() {
            let _ = fs::remove_dir_all(dir);
        }
    }
}
