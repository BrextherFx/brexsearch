use std::collections::{HashMap, VecDeque};
use std::path::PathBuf;
use std::sync::{Arc, Mutex, RwLock};

use brex_core::color::{OkLabColor, OFFICIAL_SPACE_SWATCH_PAIRS};
use brex_core::commands::{BrowserCommand, CommandRegistry};
use brex_core::models::{
    AiProviderKind, AppSettings, ArchivedTab, ArcSetupSnapshot, BookmarkNode, DeckSlide,
    DownloadState, ExtensionInfo, HistoryVisit, HomeThemeKind, InternalPageKind, KeywordShortcut,
    LinkMatchMode, MeetingItem, NewTabPlace, PermissionChoice, PinFolder, PresentationDeck,
    Profile, ProfileDataSnapshot, SearchSite, SiteAccessMode, SitePermissionRecord, SiteStyle,
    Space, SpaceRoute, SpaceStrength, SpacesExportBundle, SpacesExportProfile, SplitAxis,
    SplitPreset, TabGroup, TabItem, TabSplit, TabsLayout, UserContactCard, VeilRule,
};
use brex_core::parsing::{NetscapeBookmarksCodec, PasswordCsvCodec};
use brex_core::search::{OmniboxRanker, OmniboxSuggestion};
use brex_core::security::{
    ClickTrackerStripper, PromptInjectionDetector, SecretProtector, ShieldRuleEngine, UrlClassifier,
};
use brex_data::importers::{
    BrowserImportService, DetectedBrowserSource, ImportPreview,
};
use brex_data::sqlite::FaviconDbStore;
use brex_data::stores::{ProfileDataManager, VaultStore};
use brex_services::ai::{AiChatMessage, AiClient};
use brex_services::extensions::ExtensionService;
use brex_services::feeds::LiveFolderPoller;
use brex_services::lifecycle::{
    AppReleaseInfo, TabLifecyclePolicy, UpdateCheckOutcome, UpdateChecker,
};
use brex_services::suggestions::SearchSuggester;
use brex_services::sync::FolderSyncService;
use brex_win::dpapi::DpapiSecretProtector;
use brex_win::hello::WindowsHelloService;
use brex_win::ipc::{
    AgentBrowserBridge, AgentConsentDecision, AgentConsentPromptResult, AgentPageSnapshot,
    AgentTabSummary,
};
use brex_win::security::AgentClientIdentity;
use brex_win::system::ProtocolRegistrationService;
use brex_win::watchers::PowerSessionMonitor;
use chrono::{Duration, Utc};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tokio::sync::{mpsc, oneshot};
use uuid::Uuid;

pub const APP_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RectSpec {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PaneBoundsSpec {
    pub tab_id: Uuid,
    pub rect: RectSpec,
    pub active: bool,
}

#[derive(Debug, Clone, Copy)]
pub enum WindowCmd {
    Minimize,
    MaximizeRestore,
    Close,
    DragMove,
    DragResize(isize),
    ToggleFullscreen,
    ActivateMain,
}

pub enum HostCommand {
    SyncChromeUi,
    FocusChrome,
    DeliverOmniboxResults {
        request_id: u64,
        results: Vec<OmniboxSuggestion>,
    },
    EnsureTabLoaded {
        tab_id: Uuid,
        space_id: Uuid,
        profile_id: Uuid,
        url: String,
        is_private: bool,
        reload_from_origin: bool,
    },
    CloseTabWebView {
        tab_id: Uuid,
    },
    CaptureTabPreview {
        tab_id: Uuid,
    },
    ExecuteTabScript {
        tab_id: Uuid,
        script: String,
    },
    FindInPage {
        tab_id: Uuid,
        query: String,
        forward: bool,
        reset: bool,
    },
    TabGoBack {
        tab_id: Uuid,
    },
    TabGoForward {
        tab_id: Uuid,
    },
    TabReload {
        tab_id: Uuid,
        ignore_cache: bool,
    },
    StopTabLoading {
        tab_id: Uuid,
    },
    SetTabMuted {
        tab_id: Uuid,
        muted: bool,
    },
    SetTabZoom {
        tab_id: Uuid,
        zoom: f64,
    },
    OpenDevTools {
        tab_id: Uuid,
        open_console: bool,
    },
    ExportTabPdf {
        tab_id: Uuid,
        dest_path: String,
    },
    PrintTab {
        tab_id: Uuid,
    },
    TrySuspendTab {
        tab_id: Uuid,
    },
    DiscardTabWebView {
        tab_id: Uuid,
    },
    ResumeTab {
        tab_id: Uuid,
    },
    PushChromeJson(Value),
    UpdateLayout {
        panes: Vec<PaneBoundsSpec>,
        peek: Option<(String, RectSpec)>,
        side_panel: Option<(String, RectSpec)>,
        modal_hides_tabs: bool,
        cutouts: Vec<RectSpec>,
    },
    FocusTab {
        tab_id: Uuid,
    },
    OpenLittleWindow {
        url: String,
        title: String,
    },
    OpenFloatWindow {
        url: String,
        title: String,
    },
    ToggleGlobalLauncher,
    WindowAction(WindowCmd),
    QuitApplication,
    ShowOpenFileDialog,
    AgentReadPage {
        tab_id: Uuid,
        reply: oneshot::Sender<Option<AgentPageSnapshot>>,
    },
    AgentWaitFor {
        tab_id: Uuid,
        selector: Option<String>,
        text: Option<String>,
        timeout_ms: u32,
        reply: oneshot::Sender<bool>,
    },
    AgentAct {
        tab_id: Uuid,
        action: String,
        selector: String,
        value: Option<String>,
        reply: oneshot::Sender<(bool, String)>,
    },
    ApplyDuskAllTabs,
    CaptureTabScreenshot {
        tab_id: Uuid,
    },
    TranslateTab {
        tab_id: Uuid,
        target_lang: String,
    },
    RefreshAiPageContext {
        tab_id: Uuid,
    },
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CredentialSummary {
    pub id: Uuid,
    pub host: String,
    pub username: String,
    pub created_utc: String,
    pub last_used_utc: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PendingConsentModal {
    pub request_id: Uuid,
    pub client_name: String,
    pub executable_path: String,
    pub is_signed: bool,
    pub signer_name: Option<String>,
    pub verification_status: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedSpaceWash {
    pub start_hex: String,
    pub end_hex: String,
    pub opacity: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandDto {
    pub id: &'static str,
    pub title: &'static str,
    pub section: String,
    pub default_shortcut: &'static str,
    pub effective_shortcut: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReleaseDto {
    pub version: String,
    pub build: String,
    pub download_url: Option<String>,
    pub html_url: Option<String>,
    pub asset_name: Option<String>,
    pub notes: Option<String>,
}

pub struct BrowserState {
    pub settings: AppSettings,
    pub profiles: Vec<Profile>,
    pub active_profile_id: Uuid,
    pub snapshot: ProfileDataSnapshot,
    pub active_space_id: Uuid,
    pub active_tab_id: Option<Uuid>,
    pub active_window_id: Uuid,
    pub recent_tab_history: VecDeque<Uuid>,
    pub closed_tab_stack: Vec<ArchivedTab>,
    pub search_sites: Vec<SearchSite>,
    pub keywords: Vec<KeywordShortcut>,
    pub extensions: Vec<ExtensionInfo>,
    pub contact_card: UserContactCard,
    pub shortcut_overrides: HashMap<String, String>,
    pub arc_setup_snapshot: Option<ArcSetupSnapshot>,
    pub detected_browsers: Vec<DetectedBrowserSource>,
    pub sidebar_folded: bool,
    pub sidebar_revealed: bool,
    pub pre_fold_layout: Option<TabsLayout>,
    pub dusk_paused: bool,
    pub curtain_active: bool,
    pub media_tab_id: Option<Uuid>,
    pub media_paused: bool,
    pub agent_session_count: usize,
    pub live_preview_data_url: Option<String>,
    pub peek_url: Option<String>,
    pub peek_title: String,
    pub ai_messages: Vec<AiChatMessage>,
    pub space_ai_messages: HashMap<Uuid, Vec<AiChatMessage>>,
    pub ai_streaming: bool,
    pub ai_stream_buffer: String,
    pub ai_page_context_title: String,
    pub ai_page_context_url: String,
    pub ai_page_text: String,
    pub ai_page_injection_warning: bool,
    pub suggested_link_rule: Option<Value>,
    pub latest_release: Option<AppReleaseInfo>,
    pub update_status: String,
    pub update_error: Option<String>,
    pub update_last_checked: Option<String>,
    pub update_ready_path: Option<String>,
    pub modal_open: Option<String>,
    pub find_bar_open: bool,
    pub find_query: String,
    pub dev_bar_open: bool,
    pub style_editor_open: bool,
    pub hovered_link: String,
    pub transient_toast: Option<String>,
    pub is_fullscreen: bool,
    pub is_maximized: bool,
    pub stage_rect: RectSpec,
    pub pane_rects: HashMap<Uuid, RectSpec>,
    pub shell_cutouts: Vec<RectSpec>,
    pub modal_hides_tabs: bool,
    pub last_page_snapshots: HashMap<Uuid, (String, String, String)>,
    pub tab_blocked_counts: HashMap<Uuid, u32>,
    pub sync_last_synced: Option<String>,
    pub sync_last_error: Option<String>,
    pub sync_other_devices: Vec<String>,
    pub consent_queue: Vec<PendingConsentModal>,
    pub import_preview_cache: Option<ImportPreview>,
    pub revealed_credentials: HashMap<Uuid, String>,
}

pub struct AppState {
    pub data_manager: ProfileDataManager,
    pub vault: Arc<VaultStore>,
    pub favicons: FaviconDbStore,
    pub importer: BrowserImportService,
    pub extensions_svc: ExtensionService,
    pub ai_client: AiClient,
    pub suggester: SearchSuggester,
    pub feed_poller: LiveFolderPoller,
    pub update_checker: UpdateChecker,
    pub sync_service: Mutex<FolderSyncService>,
    pub inner: RwLock<BrowserState>,
    host_tx: RwLock<Option<mpsc::UnboundedSender<HostCommand>>>,
    win_wake: RwLock<Option<Arc<dyn Fn() + Send + Sync>>>,
    consent_waiters: Mutex<HashMap<Uuid, oneshot::Sender<AgentConsentPromptResult>>>,
    pub tab_zoom_levels: RwLock<HashMap<Uuid, f64>>,
    default_browser_cache: RwLock<(bool, std::time::Instant)>,
    hello_available_cache: bool,
    pub sleeping_since: RwLock<HashMap<Uuid, chrono::DateTime<Utc>>>,
}

impl AppState {
    pub fn initialize(custom_root: Option<PathBuf>) -> Arc<Self> {
        let data_manager = ProfileDataManager::new(custom_root);
        let protector: Arc<dyn SecretProtector> = Arc::new(DpapiSecretProtector);
        let vault = Arc::new(VaultStore::new(data_manager.vault_path(), protector.clone()));
        let favicons = FaviconDbStore::new(data_manager.favicons_db_path())
            .expect("initialize favicons sqlite db");
        let importer = BrowserImportService::new(protector);
        let extensions_svc = ExtensionService::new(data_manager.extensions_dir());

        let settings = data_manager.load_settings();
        let profiles = data_manager.load_profiles();
        let active_profile_id = profiles[0].id;
        let mut snapshot = data_manager.load_profile_snapshot(active_profile_id);
        let search_sites = data_manager.load_search_sites();
        let keywords = data_manager.load_keywords();
        let extensions = data_manager.load_extensions();
        let contact_card = data_manager.load_contact_card();
        let shortcut_overrides = data_manager.load_shortcut_overrides();
        let detected_browsers = importer.detect_installed_browsers();

        if snapshot.spaces.is_empty() {
            snapshot.spaces.push(Space::new(active_profile_id, "Personal"));
        }
        let active_space_id = snapshot.spaces[0].id;

        if settings.start_with_fresh_window {
            snapshot.tabs.retain(|t| t.is_pinned);
            snapshot.splits.clear();
        }

        // Ensure at least one active tab in current space if needed
        let mut active_tab_id = snapshot
            .windows
            .first()
            .and_then(|w| w.active_tab_id)
            .filter(|id| snapshot.tabs.iter().any(|t| t.id == *id));

        if active_tab_id.is_none() {
            if let Some(existing) = snapshot.tabs.iter().find(|t| t.space_id == active_space_id) {
                active_tab_id = Some(existing.id);
            } else {
                let fresh = TabItem::new(active_space_id, "");
                let id = fresh.id;
                snapshot.tabs.push(fresh);
                active_tab_id = Some(id);
            }
        }

        let active_window_id = snapshot
            .windows
            .first()
            .map(|w| w.id)
            .unwrap_or_else(Uuid::new_v4);

        let sync_svc = FolderSyncService::new(None);
        let sidebar_hides_until_edge = settings.sidebar_hides_until_edge;
        let state = BrowserState {
            settings,
            profiles,
            active_profile_id,
            snapshot,
            active_space_id,
            active_tab_id,
            active_window_id,
            recent_tab_history: VecDeque::from(active_tab_id.into_iter().collect::<Vec<_>>()),
            closed_tab_stack: Vec::new(),
            search_sites,
            keywords,
            extensions,
            contact_card,
            shortcut_overrides,
            arc_setup_snapshot: None,
            detected_browsers,
            sidebar_folded: sidebar_hides_until_edge,
            sidebar_revealed: false,
            pre_fold_layout: None,
            dusk_paused: false,
            curtain_active: false,
            media_tab_id: None,
            media_paused: false,
            agent_session_count: 0,
            live_preview_data_url: None,
            peek_url: None,
            peek_title: String::new(),
            ai_messages: Vec::new(),
            space_ai_messages: HashMap::new(),
            ai_streaming: false,
            ai_stream_buffer: String::new(),
            ai_page_context_title: String::new(),
            ai_page_context_url: String::new(),
            ai_page_text: String::new(),
            ai_page_injection_warning: false,
            suggested_link_rule: None,
            latest_release: None,
            update_status: "idle".to_string(),
            update_error: None,
            update_last_checked: None,
            update_ready_path: None,
            modal_open: None,
            find_bar_open: false,
            find_query: String::new(),
            dev_bar_open: false,
            style_editor_open: false,
            hovered_link: String::new(),
            transient_toast: None,
            is_fullscreen: false,
            is_maximized: false,
            stage_rect: RectSpec {
                x: 248,
                y: 8,
                width: 1000,
                height: 760,
            },
            pane_rects: HashMap::new(),
            shell_cutouts: Vec::new(),
            modal_hides_tabs: false,
            last_page_snapshots: HashMap::new(),
            tab_blocked_counts: HashMap::new(),
            sync_last_synced: None,
            sync_last_error: None,
            sync_other_devices: Vec::new(),
            consent_queue: Vec::new(),
            import_preview_cache: None,
            revealed_credentials: HashMap::new(),
        };

        let is_default = ProtocolRegistrationService::is_default_http_browser();
        let hello_avail = WindowsHelloService::is_available();

        Arc::new(Self {
            data_manager,
            vault,
            favicons,
            importer,
            extensions_svc,
            ai_client: AiClient::new(),
            suggester: SearchSuggester::new(),
            feed_poller: LiveFolderPoller::new(),
            update_checker: UpdateChecker::new(),
            sync_service: Mutex::new(sync_svc),
            inner: RwLock::new(state),
            host_tx: RwLock::new(None),
            win_wake: RwLock::new(None),
            consent_waiters: Mutex::new(HashMap::new()),
            tab_zoom_levels: RwLock::new(HashMap::new()),
            default_browser_cache: RwLock::new((is_default, std::time::Instant::now())),
            hello_available_cache: hello_avail,
            sleeping_since: RwLock::new(HashMap::new()),
        })
    }

    pub fn attach_host(
        &self,
        tx: mpsc::UnboundedSender<HostCommand>,
        wake: Arc<dyn Fn() + Send + Sync>,
    ) {
        *self.host_tx.write().unwrap() = Some(tx);
        *self.win_wake.write().unwrap() = Some(wake);
    }

    pub fn emit(&self, cmd: HostCommand) {
        if let Some(ref tx) = *self.host_tx.read().unwrap() {
            let _ = tx.send(cmd);
        }
        if let Some(ref wake) = *self.win_wake.read().unwrap() {
            wake();
        }
    }

    pub fn persist_all(&self) {
        let g = self.inner.read().unwrap();
        self.data_manager.save_settings(&g.settings);
        self.data_manager.save_profiles(&g.profiles);
        self.data_manager
            .save_profile_snapshot(g.active_profile_id, &g.snapshot);
        self.data_manager.save_search_sites(&g.search_sites);
        self.data_manager.save_keywords(&g.keywords);
        self.data_manager.save_extensions(&g.extensions);
        self.data_manager.save_contact_card(&g.contact_card);
        self.data_manager
            .save_shortcut_overrides(&g.shortcut_overrides);
    }

    pub fn persist_snapshot(&self) {
        let g = self.inner.read().unwrap();
        self.data_manager
            .save_profile_snapshot(g.active_profile_id, &g.snapshot);
    }

    pub fn persist_settings(&self) {
        let g = self.inner.read().unwrap();
        self.data_manager.save_settings(&g.settings);
    }

    pub fn compute_state_json(&self) -> Value {
        let g = self.inner.read().unwrap();
        let active_space = g
            .snapshot
            .spaces
            .iter()
            .find(|s| s.id == g.active_space_id)
            .cloned()
            .unwrap_or_else(|| g.snapshot.spaces[0].clone());

        let is_dark = matches!(
            g.settings.look,
            brex_core::models::AppearanceLook::Dark | brex_core::models::AppearanceLook::System
        );
        let (wash_start, wash_end, wash_opacity) = OkLabColor::resolve_adaptive_wash_level(
            &active_space.colour_hex,
            active_space.contrast_level,
            is_dark,
        );

        let effective = CommandRegistry::build_effective_shortcuts(Some(&g.shortcut_overrides));
        let commands: Vec<CommandDto> = CommandRegistry::all()
            .iter()
            .map(|c| CommandDto {
                id: c.id,
                title: c.title,
                section: c.section.to_string(),
                default_shortcut: c.default_shortcut,
                effective_shortcut: effective
                    .get(c.id)
                    .cloned()
                    .unwrap_or_else(|| c.default_shortcut.to_string()),
            })
            .collect();

        let creds_summary: Vec<CredentialSummary> = self
            .vault
            .get_all_credentials()
            .into_iter()
            .map(|c| CredentialSummary {
                id: c.id,
                host: c.host,
                username: c.username,
                created_utc: c.created_utc.to_rfc3339(),
                last_used_utc: c.last_used_utc.to_rfc3339(),
            })
            .collect();

        let ai_providers = [
            AiProviderKind::Local,
            AiProviderKind::Anthropic,
            AiProviderKind::OpenAi,
            AiProviderKind::Gemini,
            AiProviderKind::OpenRouter,
            AiProviderKind::Ollama,
            AiProviderKind::LmStudio,
        ];
        let mut ai_keys_configured = HashMap::new();
        for p in ai_providers {
            let has_key = self.vault.get_ai_key(p).is_some();
            ai_keys_configured.insert(p.camel_name().to_string(), has_key);
        }

        let swatches: Vec<Value> = OFFICIAL_SPACE_SWATCH_PAIRS
            .iter()
            .map(|(theme, n, hex, sec)| {
                json!({ "theme": theme, "name": n, "hex": hex, "secondary": sec })
            })
            .collect();

        let is_default_browser = {
            let mut cache = self.default_browser_cache.write().unwrap();
            if cache.1.elapsed().as_secs() >= 30 {
                cache.0 = ProtocolRegistrationService::is_default_http_browser();
                cache.1 = std::time::Instant::now();
            }
            cache.0
        };

        let media_tab = g
            .snapshot
            .tabs
            .iter()
            .find(|t| t.is_playing_audio)
            .or_else(|| {
                g.media_tab_id.and_then(|mid| {
                    g.snapshot
                        .tabs
                        .iter()
                        .find(|t| t.id == mid && Self::is_live_web_url(&t.url))
                })
            });

        let history_slice: &[HistoryVisit] = if g.snapshot.history.len() > 250 {
            &g.snapshot.history[..250]
        } else {
            &g.snapshot.history
        };

        json!({
            "version": APP_VERSION,
            "settings": g.settings,
            "profiles": g.profiles,
            "activeProfileId": g.active_profile_id,
            "spaces": g.snapshot.spaces,
            "activeSpaceId": g.active_space_id,
            "resolvedWash": ResolvedSpaceWash {
                start_hex: wash_start,
                end_hex: wash_end,
                opacity: wash_opacity,
            },
            "officialSwatches": swatches,
            "tabs": g.snapshot.tabs,
            "activeTabId": g.active_tab_id,
            "pinFolders": g.snapshot.pin_folders,
            "tabGroups": g.snapshot.tab_groups,
            "splits": g.snapshot.splits,
            "meetings": g.snapshot.meetings,
            "splitPresets": g.snapshot.split_presets,
            "decks": g.snapshot.decks,
            "suggestedLinkRule": g.suggested_link_rule,
            "bookmarks": g.snapshot.bookmarks,
            "history": history_slice,
            "archive": g.snapshot.archive,
            "downloads": g.snapshot.downloads,
            "veilRules": g.snapshot.veil_rules,
            "siteStyles": g.snapshot.site_styles,
            "sitePermissions": g.snapshot.site_permissions,
            "searchSites": g.search_sites,
            "keywords": g.keywords,
            "extensions": g.extensions,
            "contactCard": g.contact_card,
            "shortcutOverrides": g.shortcut_overrides,
            "commands": commands,
            "detectedBrowsers": g.detected_browsers,
            "importPreview": g.import_preview_cache,
            "credentialsSummary": creds_summary,
            "revealedCredentials": g.revealed_credentials,
            "trustedAgents": self.vault.get_trusted_agents(),
            "aiKeysConfigured": ai_keys_configured,
            "blockedCounts": g.tab_blocked_counts,
            "aiMessages": g.ai_messages,
            "aiStreaming": g.ai_streaming,
            "aiStreamBuffer": g.ai_stream_buffer,
            "aiPageContext": {
                "title": g.ai_page_context_title,
                "url": g.ai_page_context_url,
                "injectionWarning": g.ai_page_injection_warning,
            },
            "sidebarFolded": g.sidebar_folded,
            "sidebarRevealed": g.sidebar_revealed,
            "duskPaused": g.dusk_paused,
            "curtainActive": g.curtain_active,
            "mediaPlayer": media_tab.map(|t| json!({
                "tabId": t.id,
                "title": t.display_title(),
                "url": t.url,
                "isPlaying": t.is_playing_audio,
                "isMuted": t.is_muted,
            })),
            "agentSessionCount": g.agent_session_count,
            "livePreviewDataUrl": if g.modal_open.is_some() { &g.live_preview_data_url } else { &None },
            "peekUrl": g.peek_url,
            "peekTitle": g.peek_title,
            "modalOpen": g.modal_open,
            "findBarOpen": g.find_bar_open,
            "findQuery": g.find_query,
            "devBarOpen": g.dev_bar_open,
            "styleEditorOpen": g.style_editor_open,
            "hoveredLink": g.hovered_link,
            "transientToast": g.transient_toast,
            "consentQueue": g.consent_queue,
            "latestRelease": g.latest_release.as_ref().map(|r| ReleaseDto {
                version: r.version.clone(),
                build: r.build.clone(),
                download_url: r.download_url.clone(),
                html_url: r.html_url.clone(),
                asset_name: r.asset_name.clone(),
                notes: r.notes.clone(),
            }),
            "updateStatus": g.update_status,
            "updateError": g.update_error,
            "updateLastChecked": g.update_last_checked,
            "updateReadyToInstall": g.update_ready_path.is_some(),
            "isDefaultBrowser": is_default_browser,
            "isWindowsHelloAvailable": self.hello_available_cache,
            "arcPresetActive": g.arc_setup_snapshot.is_some(),
            "isFullscreen": g.is_fullscreen,
            "isMaximized": g.is_maximized,
            "syncStatus": {
                "lastSynced": g.sync_last_synced,
                "lastError": g.sync_last_error,
                "otherDevices": g.sync_other_devices,
            },
            "recentTabOrder": g.recent_tab_history.iter().copied().collect::<Vec<_>>(),
        })
    }

    /// Toggles sidebar visibility or collapses to Icons-only mode when enabled.
    fn toggle_sidebar_action(&self) {
        let mut persist = false;
        {
            let mut g = self.inner.write().unwrap();
            if g.settings.fold_to_icons_only && !g.settings.sidebar_hides_until_edge {
                if g.settings.tabs_layout == TabsLayout::Icons {
                    g.settings.tabs_layout = g.pre_fold_layout.take().unwrap_or(TabsLayout::Left);
                } else {
                    g.pre_fold_layout = Some(g.settings.tabs_layout);
                    g.settings.tabs_layout = TabsLayout::Icons;
                }
                g.sidebar_folded = false;
                g.sidebar_revealed = false;
                persist = true;
            } else {
                g.sidebar_folded = !g.sidebar_folded;
                if !g.sidebar_folded {
                    g.sidebar_revealed = false;
                }
            }
        }
        if persist {
            self.persist_settings();
        }
        self.emit_layout_sync();
        self.emit(HostCommand::SyncChromeUi);
    }

    pub fn resolve_omnibox(&self, query: &str, suggestions_from_engine: Option<Vec<String>>) -> Vec<OmniboxSuggestion> {
        let g = self.inner.read().unwrap();
        let active_private = g
            .active_tab_id
            .and_then(|id| g.snapshot.tabs.iter().find(|t| t.id == id))
            .map(|t| t.is_private)
            .unwrap_or(false);
        let cmds: Vec<BrowserCommand> = CommandRegistry::all().to_vec();
        let mut ranked = OmniboxRanker::rank(
            query,
            &g.snapshot.tabs,
            &g.snapshot.bookmarks,
            &g.snapshot.history,
            &cmds,
            &g.settings,
            active_private,
            suggestions_from_engine.as_deref(),
        );
        if let Some(site) = OmniboxRanker::match_site_prefix(query, &g.search_sites, &g.keywords) {
            if let Some(sp) = query.trim().find(' ') {
                let term = query.trim()[sp + 1..].trim();
                if !term.is_empty() {
                    let enc: String = url::form_urlencoded::byte_serialize(term.as_bytes()).collect();
                    let target = site.template.replace("%s", &enc);
                    if ranked.first().map(|r| r.target != target).unwrap_or(true) {
                        ranked.insert(
                            0,
                            OmniboxSuggestion {
                                kind: brex_core::search::SuggestionKind::SiteSearch,
                                title: format!("Search {} for \"{term}\"", site.name),
                                subtitle: target.clone(),
                                target,
                                score: 500.0,
                                tab_id: None,
                                command_id: None,
                            },
                        );
                    }
                }
            }
        }
        ranked
    }

    pub fn open_or_navigate_tab(
        &self,
        raw_input: &str,
        in_new_tab: bool,
        is_private: bool,
        shift_held: bool,
        space_override: Option<Uuid>,
    ) -> Uuid {
        let mut target_url = String::new();
        let mut open_space_id: Option<Uuid> = space_override;

        {
            let g = self.inner.read().unwrap();
            let trimmed = raw_input.trim();
            if !trimmed.is_empty() {
                if let Some(site) =
                    OmniboxRanker::match_site_prefix(trimmed, &g.search_sites, &g.keywords)
                {
                    let query_part = trimmed
                        .find(' ')
                        .map(|idx| trimmed[idx + 1..].trim())
                        .unwrap_or("");
                    if !query_part.is_empty() {
                        let enc: String =
                            url::form_urlencoded::byte_serialize(query_part.as_bytes()).collect();
                        target_url = site.template.replace("%s", &enc);
                    }
                }

                if target_url.is_empty() {
                    if let Some(u) =
                        UrlClassifier::try_normalize_navigable_url(trimmed, g.settings.try_https_first)
                    {
                        target_url = u;
                    } else {
                        let engine = if shift_held {
                            g.settings
                                .shift_search_engine
                                .unwrap_or(g.settings.search_engine)
                        } else {
                            g.settings.search_engine
                        };
                        let custom = if shift_held && g.settings.shift_search_engine.is_some() {
                            Some(g.settings.shift_custom_search_template.as_str())
                        } else {
                            Some(g.settings.custom_search_template.as_str())
                        };
                        target_url = UrlClassifier::build_search_url(engine, trimmed, custom);
                    }
                }

                if g.settings.remove_click_trackers {
                    target_url = ClickTrackerStripper::strip(&target_url);
                }

                if target_url.to_ascii_lowercase().starts_with("mailto:") {
                    let draft = UrlClassifier::parse_mailto(&target_url);
                    if let Some(webmail) =
                        UrlClassifier::build_webmail_compose_url(g.settings.webmail, &draft)
                    {
                        target_url = webmail;
                    }
                }

                if open_space_id.is_none() && g.settings.send_links_to_space_enabled {
                    if let Ok(parsed) = url::Url::parse(&target_url) {
                        let host = parsed.host_str().unwrap_or("").to_ascii_lowercase();
                        for route in &g.settings.space_link_routes {
                            let pat = route.site.trim().to_ascii_lowercase();
                            if pat.is_empty() {
                                continue;
                            }
                            let matched = match route.match_mode {
                                LinkMatchMode::Contains => host.contains(&pat),
                                LinkMatchMode::Equals => host == pat,
                                LinkMatchMode::StartsWith => host.starts_with(&pat),
                                LinkMatchMode::EndsWith => {
                                    host == pat || host.ends_with(&format!(".{pat}"))
                                }
                            };
                            if matched {
                                open_space_id = Some(route.space_id);
                                break;
                            }
                        }
                    }
                }
            }
        }

        let (tab_id, space_id, profile_id, load_url, load_private) = {
            let mut g = self.inner.write().unwrap();
            let space_id = open_space_id.unwrap_or(g.active_space_id);
            g.active_space_id = space_id;
            let profile_id = g
                .snapshot
                .spaces
                .iter()
                .find(|s| s.id == space_id)
                .map(|s| s.profile_id)
                .unwrap_or(g.active_profile_id);
            g.active_profile_id = profile_id;

            let reuse_active = !in_new_tab
                && g.active_tab_id.is_some()
                && g.snapshot.tabs.iter().any(|t| {
                    Some(t.id) == g.active_tab_id
                        && t.space_id == space_id
                        && (!is_private || t.is_private)
                });

            if reuse_active {
                let id = g.active_tab_id.unwrap();
                let priv_flag = if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == id) {
                    t.url = target_url.clone();
                    t.internal_page = InternalPageKind::from_url(&target_url);
                    if t.internal_page != InternalPageKind::None {
                        t.title = t.internal_page.display_title().to_string();
                    } else if target_url.is_empty() {
                        t.title = "New Tab".to_string();
                    }
                    t.is_sleeping = false;
                    t.load_error = None;
                    t.is_loading = Self::is_live_web_url(&target_url);
                    t.last_active_utc = Utc::now();
                    t.is_private
                } else {
                    false
                };
                Self::touch_recent(&mut g.recent_tab_history, id);
                (id, space_id, profile_id, target_url.clone(), priv_flag)
            } else {
                let mut tab = TabItem::new(space_id, &target_url);
                tab.is_private = is_private;
                let id = tab.id;
                let place = g.settings.new_tab_place;
                match place {
                    NewTabPlace::Top => g.snapshot.tabs.insert(0, tab),
                    NewTabPlace::AfterCurrent => {
                        let pos = g
                            .active_tab_id
                            .and_then(|aid| g.snapshot.tabs.iter().position(|t| t.id == aid))
                            .map(|i| i + 1)
                            .unwrap_or(g.snapshot.tabs.len());
                        g.snapshot.tabs.insert(pos, tab);
                    }
                    NewTabPlace::End => g.snapshot.tabs.push(tab),
                }
                g.active_tab_id = Some(id);
                Self::touch_recent(&mut g.recent_tab_history, id);
                (id, space_id, profile_id, target_url.clone(), is_private)
            }
        };

        self.persist_snapshot();
        if Self::is_live_web_url(&load_url) {
            self.emit(HostCommand::EnsureTabLoaded {
                tab_id,
                space_id,
                profile_id,
                url: load_url,
                is_private: load_private,
                reload_from_origin: false,
            });
        }
        self.emit_layout_sync();
        self.emit(HostCommand::SyncChromeUi);
        tab_id
    }

    pub fn select_tab(&self, tab_id: Uuid) {
        let (load_info, sibling_loads) = {
            let mut g = self.inner.write().unwrap();
            let Some(pos) = g.snapshot.tabs.iter().position(|t| t.id == tab_id) else {
                return;
            };
            let space_id = g.snapshot.tabs[pos].space_id;
            let url = g.snapshot.tabs[pos].url.clone();
            let is_private = g.snapshot.tabs[pos].is_private;
            let was_sleeping = g.snapshot.tabs[pos].is_sleeping;
            let split_id = g.snapshot.tabs[pos].split_id;
            g.snapshot.tabs[pos].is_sleeping = false;
            if !Self::is_live_web_url(&url) {
                g.snapshot.tabs[pos].is_loading = false;
                g.snapshot.tabs[pos].load_error = None;
            }
            g.snapshot.tabs[pos].unread_count = 0;
            g.snapshot.tabs[pos].last_active_utc = Utc::now();

            if let Some(sid) = split_id {
                if let Some(sp) = g.snapshot.splits.iter_mut().find(|s| s.id == sid) {
                    sp.focused_tab_id = Some(tab_id);
                }
            }

            g.active_tab_id = Some(tab_id);
            g.active_space_id = space_id;
            if let Some(sp) = g.snapshot.spaces.iter().find(|s| s.id == space_id) {
                g.active_profile_id = sp.profile_id;
            }
            if let Some((snap_url, snap_title, snap_text)) = g.last_page_snapshots.get(&tab_id).cloned() {
                g.ai_page_context_url = snap_url;
                g.ai_page_context_title = snap_title;
                g.ai_page_injection_warning =
                    PromptInjectionDetector::contains_injection_attempt(&snap_text);
                g.ai_page_text = snap_text;
            } else {
                let fallback_title = g
                    .snapshot
                    .tabs
                    .get(pos)
                    .map(|t| t.display_title().to_string())
                    .unwrap_or_default();
                g.ai_page_context_url = url.clone();
                g.ai_page_context_title = fallback_title;
                g.ai_page_text.clear();
                g.ai_page_injection_warning = false;
            }
            let profile_id = g.active_profile_id;
            let mut siblings = Vec::new();
            if let Some(sid) = split_id {
                if let Some(sp) = g.snapshot.splits.iter().find(|s| s.id == sid) {
                    for &stid in &sp.tab_ids {
                        if stid == tab_id {
                            continue;
                        }
                        if let Some(st) = g.snapshot.tabs.iter().find(|t| t.id == stid) {
                            if !st.is_sleeping && Self::is_live_web_url(&st.url) {
                                siblings.push((st.id, st.space_id, profile_id, st.url.clone(), st.is_private));
                            }
                        }
                    }
                }
            }
            Self::touch_recent(&mut g.recent_tab_history, tab_id);
            ((space_id, profile_id, url, is_private, was_sleeping), siblings)
        };

        if load_info.4 {
            self.sleeping_since.write().unwrap().remove(&tab_id);
            self.emit(HostCommand::ResumeTab { tab_id });
        }
        if Self::is_live_web_url(&load_info.2) {
            self.emit(HostCommand::EnsureTabLoaded {
                tab_id,
                space_id: load_info.0,
                profile_id: load_info.1,
                url: load_info.2,
                is_private: load_info.3,
                reload_from_origin: false,
            });
            self.emit(HostCommand::RefreshAiPageContext { tab_id });
        }
        for (stid, ssid, spid, su, spriv) in sibling_loads {
            self.emit(HostCommand::EnsureTabLoaded {
                tab_id: stid,
                space_id: ssid,
                profile_id: spid,
                url: su,
                is_private: spriv,
                reload_from_origin: false,
            });
        }
        self.persist_snapshot();
        self.emit_layout_sync();
        self.emit(HostCommand::SyncChromeUi);
    }

    pub fn close_tab(&self, tab_id: Uuid) {
        let mut newly_created: Option<(Uuid, Uuid, Uuid, String, bool)> = None;
        {
            let mut g = self.inner.write().unwrap();
            let Some(pos) = g.snapshot.tabs.iter().position(|t| t.id == tab_id) else {
                return;
            };
            let removed = g.snapshot.tabs.remove(pos);
            if g.media_tab_id == Some(tab_id) {
                g.media_tab_id = None;
                g.media_paused = false;
            }

            // Clean up any split memberships and keep sizes normalized
            let mut splits_to_drop = Vec::new();
            let mut dissolved_tabs = Vec::new();
            let mut surviving_split_sibling: Option<Uuid> = None;
            for sp in &mut g.snapshot.splits {
                if let Some(idx) = sp.tab_ids.iter().position(|id| *id == tab_id) {
                    sp.tab_ids.remove(idx);
                    if idx < sp.sizes.len() {
                        sp.sizes.remove(idx);
                    }
                    let fallback_sib = sp
                        .tab_ids
                        .get(idx)
                        .or_else(|| sp.tab_ids.last())
                        .copied();
                    surviving_split_sibling = fallback_sib;
                    if sp.focused_tab_id == Some(tab_id) {
                        sp.focused_tab_id = fallback_sib;
                    }
                    if sp.tab_ids.len() < 2 {
                        dissolved_tabs.extend(sp.tab_ids.iter().copied());
                        splits_to_drop.push(sp.id);
                    } else if sp.sizes.len() == sp.tab_ids.len() {
                        let sum: f64 = sp.sizes.iter().map(|v| v.max(0.0)).sum();
                        if sum > 0.0 {
                            sp.sizes = sp.sizes.iter().map(|v| v.max(0.0) / sum).collect();
                        } else {
                            let n = sp.tab_ids.len() as f64;
                            sp.sizes = vec![1.0 / n; sp.tab_ids.len()];
                        }
                    } else {
                        let n = sp.tab_ids.len() as f64;
                        sp.sizes = vec![1.0 / n; sp.tab_ids.len()];
                    }
                }
            }
            if !splits_to_drop.is_empty() {
                for t in &mut g.snapshot.tabs {
                    if t.split_id.map(|s| splits_to_drop.contains(&s)).unwrap_or(false) {
                        t.split_id = None;
                    }
                }
                for tid in &dissolved_tabs {
                    g.pane_rects.remove(tid);
                }
                g.snapshot.splits.retain(|s| !splits_to_drop.contains(&s.id));
            }

            if !removed.is_private && Self::is_live_web_url(&removed.url) {
                let arch = ArchivedTab {
                    id: Uuid::new_v4(),
                    url: removed.url.clone(),
                    title: removed.display_title().to_string(),
                    closed_utc: Utc::now(),
                    space_id: removed.space_id,
                };
                g.closed_tab_stack.push(arch.clone());
                if g.closed_tab_stack.len() > 25 {
                    g.closed_tab_stack.remove(0);
                }
                g.snapshot.archive.insert(0, arch);
            }
            g.recent_tab_history.retain(|id| *id != tab_id);
            g.pane_rects.remove(&tab_id);
            g.last_page_snapshots.remove(&tab_id);

            if g.active_tab_id == Some(tab_id) {
                let mut next_id = surviving_split_sibling.filter(|sid| {
                    g.snapshot
                        .tabs
                        .iter()
                        .any(|t| t.id == *sid && t.space_id == g.active_space_id)
                });
                if next_id.is_none() && g.settings.close_goes_back_to_previous {
                    next_id = g
                        .recent_tab_history
                        .iter()
                        .copied()
                        .find(|id| g.snapshot.tabs.iter().any(|t| t.id == *id && t.space_id == g.active_space_id));
                }
                if next_id.is_none() {
                    let space_tabs: Vec<Uuid> = g
                        .snapshot
                        .tabs
                        .iter()
                        .filter(|t| t.space_id == g.active_space_id)
                        .map(|t| t.id)
                        .collect();
                    next_id = space_tabs.first().copied();
                }
                if next_id.is_none() {
                    if g.settings.leave_new_tab_after_last || !g.settings.keep_window_after_last_tab {
                        let fresh = TabItem::new(g.active_space_id, "");
                        let fid = fresh.id;
                        g.snapshot.tabs.push(fresh);
                        next_id = Some(fid);
                    }
                }
                g.active_tab_id = next_id;
                if let Some(nid) = next_id {
                    Self::touch_recent(&mut g.recent_tab_history, nid);
                    if let Some(nt) = g.snapshot.tabs.iter().find(|t| t.id == nid) {
                        newly_created = Some((
                            nt.id,
                            nt.space_id,
                            g.active_profile_id,
                            nt.url.clone(),
                            nt.is_private,
                        ));
                    }
                }
            }
        }

        self.tab_zoom_levels.write().unwrap().remove(&tab_id);
        self.sleeping_since.write().unwrap().remove(&tab_id);
        self.emit(HostCommand::CloseTabWebView { tab_id });
        if let Some((tid, sid, pid, u, priv_flag)) = newly_created {
            if Self::is_live_web_url(&u) {
                self.emit(HostCommand::EnsureTabLoaded {
                    tab_id: tid,
                    space_id: sid,
                    profile_id: pid,
                    url: u,
                    is_private: priv_flag,
                    reload_from_origin: false,
                });
            }
        }
        self.persist_snapshot();
        self.emit_layout_sync();
        self.emit(HostCommand::SyncChromeUi);
    }

    /// Unloads an active pinned/Favorite tab's Chromium webview back to sleep and
    /// restores its home URL, keeping the Favorite tile pinned in the space grid.
    pub fn unload_pinned_tab(&self, tab_id: Uuid) {
        let is_pinned = {
            let g = self.inner.read().unwrap();
            match g.snapshot.tabs.iter().find(|t| t.id == tab_id) {
                Some(t) => t.is_pinned,
                None => return,
            }
        };
        if !is_pinned {
            self.close_tab(tab_id);
            return;
        }

        let next_load: Option<(Uuid, Uuid, Uuid, String, bool)> = {
            let mut g = self.inner.write().unwrap();
            if g.media_tab_id == Some(tab_id) {
                g.media_tab_id = None;
                g.media_paused = false;
            }

            let mut splits_to_drop = Vec::new();
            let mut dissolved_tabs = Vec::new();
            let mut surviving_split_sibling: Option<Uuid> = None;
            for sp in &mut g.snapshot.splits {
                if let Some(idx) = sp.tab_ids.iter().position(|id| *id == tab_id) {
                    sp.tab_ids.remove(idx);
                    if idx < sp.sizes.len() {
                        sp.sizes.remove(idx);
                    }
                    let fallback_sib = sp
                        .tab_ids
                        .get(idx)
                        .or_else(|| sp.tab_ids.last())
                        .copied();
                    surviving_split_sibling = fallback_sib;
                    if sp.focused_tab_id == Some(tab_id) {
                        sp.focused_tab_id = fallback_sib;
                    }
                    if sp.tab_ids.len() < 2 {
                        dissolved_tabs.extend(sp.tab_ids.iter().copied());
                        splits_to_drop.push(sp.id);
                    } else if sp.sizes.len() == sp.tab_ids.len() {
                        let sum: f64 = sp.sizes.iter().map(|v| v.max(0.0)).sum();
                        if sum > 0.0 {
                            sp.sizes = sp.sizes.iter().map(|v| v.max(0.0) / sum).collect();
                        } else {
                            let n = sp.tab_ids.len() as f64;
                            sp.sizes = vec![1.0 / n; sp.tab_ids.len()];
                        }
                    } else {
                        let n = sp.tab_ids.len() as f64;
                        sp.sizes = vec![1.0 / n; sp.tab_ids.len()];
                    }
                }
            }
            if !splits_to_drop.is_empty() {
                for t in &mut g.snapshot.tabs {
                    if t.split_id.map(|s| splits_to_drop.contains(&s)).unwrap_or(false) {
                        t.split_id = None;
                    }
                }
                for tid in &dissolved_tabs {
                    g.pane_rects.remove(tid);
                }
                g.snapshot.splits.retain(|s| !splits_to_drop.contains(&s.id));
            }

            let space_id = g
                .snapshot
                .tabs
                .iter()
                .find(|t| t.id == tab_id)
                .map(|t| t.space_id)
                .unwrap_or(g.active_space_id);

            if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == tab_id) {
                t.split_id = None;
                t.is_sleeping = true;
                t.is_loading = false;
                t.load_error = None;
                t.can_go_back = false;
                t.can_go_forward = false;
                if let Some(home) = t.pin_home_url.clone() {
                    if !home.is_empty() {
                        t.url = home;
                    }
                }
            }

            g.recent_tab_history.retain(|id| *id != tab_id);
            g.pane_rects.remove(&tab_id);
            g.last_page_snapshots.remove(&tab_id);

            let mut out_next = None;
            if g.active_tab_id == Some(tab_id) {
                let mut next_id = surviving_split_sibling.filter(|sid| {
                    g.snapshot
                        .tabs
                        .iter()
                        .any(|t| t.id == *sid && t.space_id == space_id)
                });
                if next_id.is_none() {
                    next_id = g.recent_tab_history.iter().copied().find(|id| {
                        g.snapshot
                            .tabs
                            .iter()
                            .any(|t| t.id == *id && t.space_id == space_id && (!t.is_pinned || !t.is_sleeping))
                    });
                }
                if next_id.is_none() {
                    next_id = g
                        .snapshot
                        .tabs
                        .iter()
                        .find(|t| t.space_id == space_id && !t.is_pinned)
                        .map(|t| t.id);
                }
                if next_id.is_none() {
                    let fresh = TabItem::new(space_id, "");
                    let fid = fresh.id;
                    g.snapshot.tabs.push(fresh);
                    next_id = Some(fid);
                }
                g.active_tab_id = next_id;
                g.active_space_id = space_id;
                if let Some(nid) = next_id {
                    Self::touch_recent(&mut g.recent_tab_history, nid);
                    let active_pid = g.active_profile_id;
                    if let Some(nt) = g.snapshot.tabs.iter_mut().find(|t| t.id == nid) {
                        nt.is_sleeping = false;
                        out_next = Some((
                            nt.id,
                            nt.space_id,
                            active_pid,
                            nt.url.clone(),
                            nt.is_private,
                        ));
                    }
                }
            }
            out_next
        };

        self.tab_zoom_levels.write().unwrap().remove(&tab_id);
        self.sleeping_since
            .write()
            .unwrap()
            .insert(tab_id, Utc::now());
        self.emit(HostCommand::CloseTabWebView { tab_id });
        if let Some((tid, sid, pid, u, priv_flag)) = next_load {
            if Self::is_live_web_url(&u) {
                self.emit(HostCommand::EnsureTabLoaded {
                    tab_id: tid,
                    space_id: sid,
                    profile_id: pid,
                    url: u,
                    is_private: priv_flag,
                    reload_from_origin: false,
                });
            }
        }
        self.persist_snapshot();
        self.emit_layout_sync();
        self.emit(HostCommand::SyncChromeUi);
    }

    pub fn reopen_closed_tab(&self) {
        let restored = {
            let mut g = self.inner.write().unwrap();
            let Some(arch) = g.closed_tab_stack.pop() else {
                return;
            };
            let mut t = TabItem::new(g.active_space_id, &arch.url);
            t.title = arch.title;
            let tid = t.id;
            let sid = t.space_id;
            let pid = g.active_profile_id;
            let u = t.url.clone();
            g.snapshot.tabs.push(t);
            g.active_tab_id = Some(tid);
            Self::touch_recent(&mut g.recent_tab_history, tid);
            (tid, sid, pid, u)
        };
        if Self::is_live_web_url(&restored.3) {
            self.emit(HostCommand::EnsureTabLoaded {
                tab_id: restored.0,
                space_id: restored.1,
                profile_id: restored.2,
                url: restored.3,
                is_private: false,
                reload_from_origin: false,
            });
        }
        self.persist_snapshot();
        self.emit_layout_sync();
        self.emit(HostCommand::SyncChromeUi);
    }

    pub fn create_split_for_current(&self, second_url: Option<&str>) {
        let (to_load, blank_split_tab): (Vec<(Uuid, Uuid, Uuid, String, bool)>, Option<Uuid>) = {
            let mut g = self.inner.write().unwrap();
            let Some(active_id) = g.active_tab_id else {
                return;
            };
            let space_id = g.active_space_id;
            let profile_id = g.active_profile_id;

            let normalized_second = match second_url.map(str::trim).filter(|s| !s.is_empty()) {
                Some(raw_second) => {
                    UrlClassifier::try_normalize_navigable_url(raw_second, g.settings.try_https_first)
                        .unwrap_or_else(|| raw_second.to_string())
                }
                None if g.settings.split_opens_search => String::new(),
                None => "https://www.google.com".to_string(),
            };
            let new_tab = TabItem::new(space_id, normalized_second);
            let new_id = new_tab.id;
            let new_url = new_tab.url.clone();
            g.snapshot.tabs.push(new_tab);

            let existing_split_id = g
                .snapshot
                .tabs
                .iter()
                .find(|t| t.id == active_id)
                .and_then(|t| t.split_id);

            let mut out = Vec::new();
            if let Some(sid) = existing_split_id {
                if let Some(sp) = g.snapshot.splits.iter_mut().find(|s| s.id == sid) {
                    if sp.tab_ids.len() < 4 {
                        sp.tab_ids.push(new_id);
                        let n = sp.tab_ids.len() as f64;
                        sp.sizes = vec![1.0 / n; sp.tab_ids.len()];
                        sp.focused_tab_id = Some(new_id);
                        if let Some(nt) = g.snapshot.tabs.iter_mut().find(|t| t.id == new_id) {
                            nt.split_id = Some(sid);
                        }
                    }
                }
            } else {
                let sid = Uuid::new_v4();
                let split = TabSplit {
                    id: sid,
                    tab_ids: vec![active_id, new_id],
                    axis: SplitAxis::Horizontal,
                    sizes: vec![0.5, 0.5],
                    focused_tab_id: Some(new_id),
                };
                if let Some(at) = g.snapshot.tabs.iter_mut().find(|t| t.id == active_id) {
                    at.split_id = Some(sid);
                    if Self::is_live_web_url(&at.url) {
                        out.push((at.id, at.space_id, profile_id, at.url.clone(), at.is_private));
                    }
                }
                if let Some(nt) = g.snapshot.tabs.iter_mut().find(|t| t.id == new_id) {
                    nt.split_id = Some(sid);
                }
                g.snapshot.splits.push(split);
            }
            g.active_tab_id = Some(new_id);
            Self::touch_recent(&mut g.recent_tab_history, new_id);
            let blank_id = if new_url.is_empty() {
                Some(new_id)
            } else {
                if Self::is_live_web_url(&new_url) {
                    out.push((new_id, space_id, profile_id, new_url, false));
                }
                None
            };
            (out, blank_id)
        };

        for (tid, sid, pid, u, priv_flag) in to_load {
            self.emit(HostCommand::EnsureTabLoaded {
                tab_id: tid,
                space_id: sid,
                profile_id: pid,
                url: u,
                is_private: priv_flag,
                reload_from_origin: false,
            });
        }
        self.persist_snapshot();
        self.emit_layout_sync();
        self.emit(HostCommand::SyncChromeUi);
        if let Some(tid) = blank_split_tab {
            self.emit(HostCommand::PushChromeJson(json!({
                "type": "ui_action",
                "action": "open_split_search",
                "tabId": tid,
            })));
        }
    }

    pub fn record_history_visit(&self, url: &str, title: &str) {
        if !Self::is_live_web_url(url) {
            return;
        }
        let mut g = self.inner.write().unwrap();
        let is_priv = g
            .active_tab_id
            .and_then(|id| g.snapshot.tabs.iter().find(|t| t.id == id))
            .map(|t| t.is_private)
            .unwrap_or(false);
        if is_priv {
            return;
        }
        let key = url.trim_end_matches('/').to_ascii_lowercase();
        let now = Utc::now();
        if let Some(pos) = g.snapshot.history.iter().position(|v| v.key == key) {
            let mut h = g.snapshot.history.remove(pos);
            h.count = h.count.saturating_add(1);
            if !title.trim().is_empty() {
                h.title = title.to_string();
            }
            h.last_visited_utc = now;
            g.snapshot.history.insert(0, h);
        } else {
            g.snapshot.history.insert(
                0,
                HistoryVisit {
                    url: url.to_string(),
                    key,
                    title: if title.trim().is_empty() {
                        url.to_string()
                    } else {
                        title.to_string()
                    },
                    count: 1,
                    last_visited_utc: now,
                    page_text: None,
                },
            );
        }
        let retain_days = g.settings.history_retention_days.max(1) as i64;
        let cutoff = now - Duration::days(retain_days);
        g.snapshot.history.retain(|v| v.last_visited_utc >= cutoff);
        if g.snapshot.history.len() > 2500 {
            g.snapshot.history.truncate(2500);
        }
    }

    pub fn emit_layout_sync(&self) {
        let g = self.inner.read().unwrap();
        let modal_hides = g.modal_hides_tabs || g.modal_open.is_some();
        let peek = g.peek_url.as_ref().map(|u| {
            let sr = g.stage_rect;
            let w = ((sr.width as f64) * 0.78).round().clamp(520.0, 960.0) as i32;
            let h = ((sr.height as f64) * 0.80).round().clamp(420.0, 740.0) as i32;
            let x = sr.x + (sr.width - w) / 2;
            let y = sr.y + (sr.height - h) / 2 + 22;
            (u.clone(), RectSpec { x, y, width: w, height: (h - 44).max(200) })
        });
        let side_panel = if g.settings.show_side_panel {
            g.settings.side_panel_current_url.as_ref().filter(|u| !u.trim().is_empty() && !u.starts_with("ai://")).map(|u| {
                let sr = g.stage_rect;
                let w = (g.settings.side_panel_width.round() as i32).clamp(260, 480);
                (
                    u.clone(),
                    RectSpec {
                        x: sr.x + sr.width - w + 8,
                        y: sr.y + 44,
                        width: (w - 16).max(200),
                        height: (sr.height - 56).max(200),
                    },
                )
            })
        } else {
            None
        };

        let mut panes = Vec::new();
        if let Some(aid) = g.active_tab_id {
            if let Some(atab) = g.snapshot.tabs.iter().find(|t| t.id == aid) {
                if let Some(sid) = atab.split_id {
                    if let Some(sp) = g.snapshot.splits.iter().find(|s| s.id == sid) {
                        let active_focus = sp.focused_tab_id.unwrap_or(aid);
                        for &tid in &sp.tab_ids {
                            if let Some(tab) = g.snapshot.tabs.iter().find(|t| t.id == tid) {
                                if Self::is_live_web_url(&tab.url) {
                                    if let Some(&rect) = g.pane_rects.get(&tid) {
                                        panes.push(PaneBoundsSpec {
                                            tab_id: tid,
                                            rect,
                                            active: tid == active_focus,
                                        });
                                    }
                                }
                            }
                        }
                    }
                } else if Self::is_live_web_url(&atab.url) {
                    panes.push(PaneBoundsSpec {
                        tab_id: aid,
                        rect: g.stage_rect,
                        active: true,
                    });
                }
            }
        }

        let cutouts = g.shell_cutouts.clone();
        drop(g);
        self.emit(HostCommand::UpdateLayout {
            panes,
            peek,
            side_panel,
            modal_hides_tabs: modal_hides,
            cutouts,
        });
    }

    pub fn is_live_web_url(url: &str) -> bool {
        let u = url.trim().to_ascii_lowercase();
        !u.is_empty() && !u.starts_with("search://")
    }

    fn touch_recent(q: &mut VecDeque<Uuid>, id: Uuid) {
        q.retain(|x| *x != id);
        q.push_front(id);
        if q.len() > 40 {
            q.pop_back();
        }
    }

    fn validate_http_page_url(raw: &str) -> Option<String> {
        let trimmed = raw.trim();
        if trimmed.is_empty() || trimmed.len() > 4096 {
            return None;
        }
        let parsed = url::Url::parse(trimmed).ok()?;
        if matches!(parsed.scheme(), "http" | "https") {
            Some(parsed.to_string())
        } else {
            None
        }
    }

    /// Strictly isolated entry point for `window.brexPage.postMessage` from untrusted
    /// webpage content. Privileged shell actions (AI keys, settings mutations,
    /// file dialogs, downloads, credential reveal) are intentionally unreachable here.
    pub fn handle_page_webview_message(self: &Arc<Self>, raw: &str, source_tab_id: Uuid) {
        let Ok(msg) = serde_json::from_str::<Value>(raw) else {
            return;
        };
        let msg_type = msg.get("type").and_then(|v| v.as_str()).unwrap_or("");
        match msg_type {
            "hover_link" => {
                let mut href = msg.get("href").and_then(|v| v.as_str()).unwrap_or("").to_string();
                if href.len() > 2048 {
                    href.truncate(2048);
                }
                let changed = {
                    let mut g = self.inner.write().unwrap();
                    if g.hovered_link != href {
                        g.hovered_link = href.clone();
                        true
                    } else {
                        false
                    }
                };
                if changed {
                    self.emit(HostCommand::PushChromeJson(json!({
                        "type": "hover_link",
                        "href": href,
                    })));
                }
            }
            "peek_link" => {
                let raw_u = msg
                    .get("href")
                    .or_else(|| msg.get("url"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("");
                if let Some(url) = Self::validate_http_page_url(raw_u) {
                    let title = msg
                        .get("title")
                        .and_then(|v| v.as_str())
                        .filter(|s| !s.trim().is_empty())
                        .map(|s| s.chars().take(240).collect::<String>())
                        .unwrap_or_else(|| url.clone());
                    let mut g = self.inner.write().unwrap();
                    g.peek_url = Some(url);
                    g.peek_title = title;
                    g.modal_open = Some("peek".to_string());
                    drop(g);
                    self.emit_layout_sync();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "split_link" => {
                let raw_u = msg
                    .get("href")
                    .or_else(|| msg.get("url"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("");
                if let Some(url) = Self::validate_http_page_url(raw_u) {
                    self.create_split_for_current(Some(&url));
                }
            }
            "nav_back" => {
                if self.inner.read().unwrap().settings.backspace_goes_back {
                    self.emit(HostCommand::TabGoBack {
                        tab_id: source_tab_id,
                    });
                }
            }
            "veil_pick" => {
                let curtain_active = self.inner.read().unwrap().curtain_active;
                if !curtain_active {
                    return;
                }
                if let (Some(sel), Some(label)) = (
                    msg.get("selector").and_then(|v| v.as_str()),
                    msg.get("label").and_then(|v| v.as_str()),
                ) {
                    let tab_host = {
                        let g = self.inner.read().unwrap();
                        g.snapshot
                            .tabs
                            .iter()
                            .find(|t| t.id == source_tab_id)
                            .and_then(|t| url::Url::parse(&t.url).ok())
                            .and_then(|u| u.host_str().map(str::to_string))
                            .unwrap_or_default()
                    };
                    if !tab_host.is_empty() && !sel.trim().is_empty() && sel.len() <= 512 {
                        let rule = VeilRule {
                            id: Uuid::new_v4(),
                            host: tab_host,
                            selector: sel.to_string(),
                            label: label.chars().take(120).collect(),
                            note: None,
                            date: Utc::now(),
                            width: msg.get("width").and_then(|v| v.as_f64()),
                            height: msg.get("height").and_then(|v| v.as_f64()),
                            dx: msg.get("dx").and_then(|v| v.as_f64()),
                            dy: msg.get("dy").and_then(|v| v.as_f64()),
                        };
                        self.inner.write().unwrap().snapshot.veil_rules.push(rule);
                        self.persist_snapshot();
                        self.emit(HostCommand::SyncChromeUi);
                    }
                }
            }
            "veil_done" => {
                let mut g = self.inner.write().unwrap();
                if g.curtain_active {
                    g.curtain_active = false;
                    drop(g);
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "media_state" => {
                let playing = msg.get("playing").and_then(|v| v.as_bool()).unwrap_or(false);
                let mut g = self.inner.write().unwrap();
                if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == source_tab_id) {
                    t.is_playing_audio = playing;
                }
                drop(g);
                self.emit(HostCommand::SyncChromeUi);
            }
            "draft_state" => {
                let dirty = msg.get("dirty").and_then(|v| v.as_bool()).unwrap_or(false);
                if let Some(t) = self
                    .inner
                    .write()
                    .unwrap()
                    .snapshot
                    .tabs
                    .iter_mut()
                    .find(|t| t.id == source_tab_id)
                {
                    t.has_unsaved_draft = dirty;
                }
            }
            "read_progress" => {
                let prog = msg.get("progress").and_then(|v| v.as_f64()).unwrap_or(0.0);
                if prog.is_finite() {
                    if let Some(t) = self
                        .inner
                        .write()
                        .unwrap()
                        .snapshot
                        .tabs
                        .iter_mut()
                        .find(|t| t.id == source_tab_id)
                    {
                        t.read_progress = prog.clamp(0.0, 1.0);
                    }
                }
            }
            "credentials_submit" => {
                let (save_allowed, tab_host) = {
                    let g = self.inner.read().unwrap();
                    let h = g
                        .snapshot
                        .tabs
                        .iter()
                        .find(|t| t.id == source_tab_id)
                        .and_then(|t| url::Url::parse(&t.url).ok())
                        .and_then(|u| u.host_str().map(str::to_string))
                        .unwrap_or_default();
                    (g.settings.offer_to_save_passwords, h)
                };
                if save_allowed && !tab_host.is_empty() {
                    if let (Some(host), Some(user), Some(pass)) = (
                        msg.get("host").and_then(|v| v.as_str()),
                        msg.get("username").and_then(|v| v.as_str()),
                        msg.get("password").and_then(|v| v.as_str()),
                    ) {
                        // Bind credential host strictly to active page host to stop cross-origin overwrite
                        let host_matches = host.eq_ignore_ascii_case(&tab_host);
                        let never = self
                            .inner
                            .read()
                            .unwrap()
                            .settings
                            .never_save_password_sites
                            .iter()
                            .any(|h| h.eq_ignore_ascii_case(&tab_host));
                        if host_matches && !never && !pass.is_empty() {
                            self.vault.save_or_update_credential(&tab_host, user, pass);
                            self.inner.write().unwrap().transient_toast =
                                Some(format!("Saved password for {tab_host}"));
                            self.emit(HostCommand::SyncChromeUi);
                        }
                    }
                }
            }
            _ => {}
        }
    }

    pub fn handle_webview_message(self: &Arc<Self>, raw: &str, source_tab_id: Option<Uuid>) {
        let Ok(msg) = serde_json::from_str::<Value>(raw) else {
            return;
        };
        let msg_type = msg.get("type").and_then(|v| v.as_str()).unwrap_or("");
        match msg_type {
            // Messages from Chrome Shell UI:
            "ui_ready" => {
                self.emit_layout_sync();
                self.emit(HostCommand::SyncChromeUi);
            }
            "set_layout_geometry" => {
                let mut g = self.inner.write().unwrap();
                if let Some(sr) = msg.get("stage").and_then(|v| serde_json::from_value::<RectSpec>(v.clone()).ok()) {
                    g.stage_rect = sr;
                }
                if let Some(obj) = msg.get("panes").and_then(|v| v.as_object()) {
                    g.pane_rects.clear();
                    for (k, v) in obj {
                        if let (Ok(id), Ok(r)) = (Uuid::parse_str(k), serde_json::from_value::<RectSpec>(v.clone())) {
                            g.pane_rects.insert(id, r);
                        }
                    }
                }
                if let Some(arr) = msg.get("cutouts").and_then(|v| v.as_array()) {
                    g.shell_cutouts = arr
                        .iter()
                        .filter_map(|v| serde_json::from_value::<RectSpec>(v.clone()).ok())
                        .collect();
                } else {
                    g.shell_cutouts.clear();
                }
                g.modal_hides_tabs = msg.get("modalOpen").and_then(|v| v.as_bool()).unwrap_or(false);
                if g.modal_hides_tabs && g.modal_open.is_none() {
                    g.modal_open = Some("ui".to_string());
                } else if !g.modal_hides_tabs && g.peek_url.is_none() {
                    g.modal_open = None;
                    g.live_preview_data_url = None;
                }
                drop(g);
                self.emit_layout_sync();
            }
            "navigate" => {
                {
                    let mut g = self.inner.write().unwrap();
                    g.modal_hides_tabs = false;
                    g.modal_open = None;
                    g.peek_url = None;
                    g.peek_title.clear();
                }
                let q = msg.get("input").and_then(|v| v.as_str()).unwrap_or("");
                let mut new_tab = msg.get("newTab").and_then(|v| v.as_bool()).unwrap_or(false);
                let priv_flag = msg.get("private").and_then(|v| v.as_bool()).unwrap_or(false);
                let shift = msg.get("shift").and_then(|v| v.as_bool()).unwrap_or(false);
                let mut space_id = msg
                    .get("spaceId")
                    .and_then(|v| v.as_str())
                    .and_then(|s| Uuid::parse_str(s).ok());
                if let Some(target_tid) = msg
                    .get("targetTabId")
                    .and_then(|v| v.as_str())
                    .and_then(|s| Uuid::parse_str(s).ok())
                {
                    let mut g = self.inner.write().unwrap();
                    if let Some(tab_sp) = g.snapshot.tabs.iter().find(|t| t.id == target_tid).map(|t| t.space_id) {
                        g.active_tab_id = Some(target_tid);
                        if space_id.is_none() {
                            space_id = Some(tab_sp);
                        }
                        if let Some(split_id) = g.snapshot.tabs.iter().find(|t| t.id == target_tid).and_then(|t| t.split_id) {
                            if let Some(sp) = g.snapshot.splits.iter_mut().find(|s| s.id == split_id) {
                                sp.focused_tab_id = Some(target_tid);
                            }
                        }
                        new_tab = false;
                    }
                }
                self.open_or_navigate_tab(q, new_tab, priv_flag, shift, space_id);
            }
            "omnibox_query" => {
                let q = msg.get("query").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let req_id = msg.get("requestId").and_then(|v| v.as_u64()).unwrap_or(0);
                // Immediately deliver instant local suggestions (tabs, pins, bookmarks, history, commands)
                let instant = self.resolve_omnibox(&q, None);
                self.emit(HostCommand::DeliverOmniboxResults {
                    request_id: req_id,
                    results: instant,
                });

                let this = Arc::clone(self);
                let (engine_suggest, engine, custom) = {
                    let g = self.inner.read().unwrap();
                    (
                        g.settings.engine_suggests,
                        g.settings.search_engine,
                        g.settings.custom_suggest_template.clone(),
                    )
                };
                if engine_suggest && !q.trim().is_empty() {
                    tokio::spawn(async move {
                        let net_sug = this.suggester.suggest(engine, &q, Some(&custom)).await;
                        if !net_sug.is_empty() {
                            let list = this.resolve_omnibox(&q, Some(net_sug));
                            this.emit(HostCommand::DeliverOmniboxResults {
                                request_id: req_id,
                                results: list,
                            });
                        }
                    });
                }
            }
            "download_open" => {
                if let Some(id) = msg.get("id").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let path = self
                        .inner
                        .read()
                        .unwrap()
                        .snapshot
                        .downloads
                        .iter()
                        .find(|d| d.id == id)
                        .map(|d| d.destination_path.clone());
                    if let Some(p) = path {
                        if std::path::Path::new(&p).exists() {
                            let _ = std::process::Command::new("explorer.exe").arg(&p).spawn();
                        }
                    }
                }
            }
            "download_reveal" => {
                if let Some(id) = msg.get("id").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let path = self
                        .inner
                        .read()
                        .unwrap()
                        .snapshot
                        .downloads
                        .iter()
                        .find(|d| d.id == id)
                        .map(|d| d.destination_path.clone());
                    if let Some(p) = path {
                        let _ = std::process::Command::new("explorer.exe").arg(format!("/select,{p}")).spawn();
                    }
                }
            }
            "download_clear" => {
                self.inner.write().unwrap().snapshot.downloads.retain(|d| {
                    matches!(d.state, DownloadState::Downloading | DownloadState::Paused)
                });
                self.persist_snapshot();
                self.emit(HostCommand::SyncChromeUi);
            }
            "select_tab" => {
                if let Some(id) = msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    self.select_tab(id);
                    if msg.get("focusContent").and_then(|v| v.as_bool()).unwrap_or(false) {
                        let is_live = self
                            .inner
                            .read()
                            .unwrap()
                            .snapshot
                            .tabs
                            .iter()
                            .find(|t| t.id == id)
                            .map(|t| Self::is_live_web_url(&t.url))
                            .unwrap_or(false);
                        if is_live {
                            self.emit(HostCommand::FocusTab { tab_id: id });
                        }
                    }
                }
            }
            "space_play_pause" => {
                let (live_tid, is_active) = {
                    let g = self.inner.read().unwrap();
                    let active_live = g.active_tab_id.filter(|aid| {
                        g.snapshot
                            .tabs
                            .iter()
                            .find(|t| t.id == *aid)
                            .map(|t| Self::is_live_web_url(&t.url))
                            .unwrap_or(false)
                    });
                    if let Some(aid) = active_live {
                        (Some(aid), true)
                    } else {
                        let media_live = g.media_tab_id.filter(|mid| {
                            g.snapshot
                                .tabs
                                .iter()
                                .find(|t| t.id == *mid)
                                .map(|t| Self::is_live_web_url(&t.url))
                                .unwrap_or(false)
                        });
                        (media_live, false)
                    }
                };
                if let Some(tid) = live_tid {
                    {
                        let mut g = self.inner.write().unwrap();
                        if g.snapshot.tabs.iter().any(|t| t.id == tid && t.is_playing_audio) || g.media_tab_id == Some(tid) {
                            g.media_tab_id = Some(tid);
                        }
                    }
                    self.emit(HostCommand::ExecuteTabScript {
                        tab_id: tid,
                        script: "try{if(!window.__searchTogglePrimaryVideo?.()){const v=document.querySelector('video,audio');if(v){v.paused?v.play().catch(()=>{}):v.pause();}}}catch{}".to_string(),
                    });
                    if is_active {
                        self.emit(HostCommand::FocusTab { tab_id: tid });
                    }
                }
            }
            "media_control" => {
                let action = msg.get("action").and_then(|v| v.as_str()).unwrap_or("");
                let tid = msg
                    .get("tabId")
                    .and_then(|v| v.as_str())
                    .and_then(|s| Uuid::parse_str(s).ok())
                    .or_else(|| self.inner.read().unwrap().media_tab_id);
                if let Some(id) = tid {
                    match action {
                        "focus" => {
                            let target_space = self
                                .inner
                                .read()
                                .unwrap()
                                .snapshot
                                .tabs
                                .iter()
                                .find(|t| t.id == id)
                                .map(|t| t.space_id);
                            if let Some(sid) = target_space {
                                self.inner.write().unwrap().active_space_id = sid;
                            }
                            self.select_tab(id);
                            self.emit(HostCommand::FocusTab { tab_id: id });
                        }
                        "mute" => {
                            let muted = {
                                let mut g = self.inner.write().unwrap();
                                if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == id) {
                                    t.is_muted = !t.is_muted;
                                    t.is_muted
                                } else {
                                    false
                                }
                            };
                            self.emit(HostCommand::SetTabMuted { tab_id: id, muted });
                            self.emit(HostCommand::SyncChromeUi);
                        }
                        "toggle" => {
                            {
                                let mut g = self.inner.write().unwrap();
                                g.media_tab_id = Some(id);
                                if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == id) {
                                    t.is_playing_audio = !t.is_playing_audio;
                                    g.media_paused = !t.is_playing_audio;
                                }
                            }
                            self.emit(HostCommand::ExecuteTabScript {
                                tab_id: id,
                                script: "window.__searchMediaControl?.('toggle')".to_string(),
                            });
                            self.emit(HostCommand::SyncChromeUi);
                        }
                        "prev" => {
                            self.emit(HostCommand::ExecuteTabScript {
                                tab_id: id,
                                script: "window.__searchMediaControl?.('prev')".to_string(),
                            });
                        }
                        "next" => {
                            self.emit(HostCommand::ExecuteTabScript {
                                tab_id: id,
                                script: "window.__searchMediaControl?.('next')".to_string(),
                            });
                        }
                        "dismiss" => {
                            let mut g = self.inner.write().unwrap();
                            if g.media_tab_id == Some(id) {
                                g.media_tab_id = None;
                                g.media_paused = false;
                            }
                            drop(g);
                            self.emit(HostCommand::SyncChromeUi);
                        }
                        _ => {}
                    }
                }
            }
            "pane_nav" => {
                if let (Some(id), Some(action)) = (
                    msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()),
                    msg.get("action").and_then(|v| v.as_str()),
                ) {
                    self.select_tab(id);
                    match action {
                        "back" => self.emit(HostCommand::TabGoBack { tab_id: id }),
                        "forward" => self.emit(HostCommand::TabGoForward { tab_id: id }),
                        "reload" => self.emit(HostCommand::TabReload {
                            tab_id: id,
                            ignore_cache: false,
                        }),
                        "stop" => self.emit(HostCommand::StopTabLoading { tab_id: id }),
                        _ => {}
                    }
                }
            }
            "new_tab" => {
                let priv_flag = msg.get("private").and_then(|v| v.as_bool()).unwrap_or(false);
                let u = msg.get("url").and_then(|v| v.as_str()).unwrap_or("");
                if u.is_empty() && !priv_flag && self.inner.read().unwrap().settings.new_tab_opens_omnibox {
                    self.emit(HostCommand::PushChromeJson(json!({
                        "type": "ui_action",
                        "action": "open_omnibox",
                        "newTab": true,
                    })));
                } else {
                    self.open_or_navigate_tab(u, true, priv_flag, false, None);
                }
            }
            "close_tab" => {
                if let Some(id) = msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    self.close_tab(id);
                }
            }
            "unload_pinned_tab" => {
                if let Some(id) = msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    self.unload_pinned_tab(id);
                }
            }
            "pin_tab" => {
                if let Some(id) = msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let is_row = msg.get("asRow").and_then(|v| v.as_bool());
                    let mut g = self.inner.write().unwrap();
                    let pins_as_rows = g.settings.pins_as_rows;
                    if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == id) {
                        t.is_pinned = !t.is_pinned;
                        if t.is_pinned {
                            if t.pin_home_url.is_none() && !t.url.is_empty() {
                                t.pin_home_url = Some(t.url.clone());
                            }
                            if let Some(r) = is_row {
                                t.is_pin_row = r;
                            } else {
                                t.is_pin_row = pins_as_rows;
                            }
                        } else {
                            t.pin_folder_id = None;
                        }
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "toggle_pin_row" => {
                if let Some(id) = msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let mut g = self.inner.write().unwrap();
                    if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == id) {
                        if t.is_pinned {
                            t.is_pin_row = !t.is_pin_row;
                        } else {
                            t.is_pinned = true;
                            t.is_pin_row = true;
                        }
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "add_favorite_tile" => {
                let raw_u = msg.get("url").and_then(|v| v.as_str()).unwrap_or("").trim();
                if let Some(u) = UrlClassifier::try_normalize_navigable_url(raw_u, true) {
                    let title = msg
                        .get("title")
                        .and_then(|v| v.as_str())
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                        .map(str::to_string)
                        .unwrap_or_else(|| {
                            url::Url::parse(&u)
                                .ok()
                                .and_then(|p| p.host_str().map(|h| h.trim_start_matches("www.").to_string()))
                                .unwrap_or_else(|| u.clone())
                        });
                    let mut g = self.inner.write().unwrap();
                    let sid = g.active_space_id;
                    let mut t = TabItem::new(sid, u);
                    t.title = title.clone();
                    t.custom_name = Some(title);
                    t.pin_home_url = Some(t.url.clone());
                    t.is_pinned = true;
                    t.is_pin_row = false;
                    t.is_sleeping = true;
                    g.snapshot.tabs.push(t);
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "load_demo_workspace" => {
                let mut g = self.inner.write().unwrap();
                let sid = g.active_space_id;
                let favs = [
                    ("Gmail", "https://mail.google.com"),
                    ("Calendar", "https://calendar.google.com"),
                    ("Notion", "https://www.notion.so"),
                    ("Figma", "https://www.figma.com"),
                    ("Reddit", "https://www.reddit.com"),
                    ("NYTimes", "https://www.nytimes.com"),
                ];
                for (name, url) in favs {
                    if !g.snapshot.tabs.iter().any(|t| t.space_id == sid && t.url == url) {
                        let mut t = TabItem::new(sid, url);
                        t.title = name.to_string();
                        t.custom_name = Some(name.to_string());
                        t.pin_home_url = Some(t.url.clone());
                        t.is_pinned = true;
                        t.is_pin_row = false;
                        t.is_sleeping = true;
                        g.snapshot.tabs.push(t);
                    }
                }
                if !g.snapshot.tabs.iter().any(|t| t.space_id == sid && t.url == "https://open.spotify.com") {
                    let mut sp_row = TabItem::new(sid, "https://open.spotify.com");
                    sp_row.title = "Spotify".to_string();
                    sp_row.custom_name = Some("Spotify".to_string());
                    sp_row.is_pinned = true;
                    sp_row.is_pin_row = true;
                    g.snapshot.tabs.push(sp_row);
                }
                if !g.snapshot.pin_folders.iter().any(|f| f.space_id == sid && f.name == "Read Later") {
                    let mut pf = PinFolder::new(sid, "Read Later");
                    pf.collapsed = false;
                    let fid = pf.id;
                    g.snapshot.pin_folders.push(pf);
                    for (t_title, t_url) in [
                        ("Hacker News", "https://news.ycombinator.com"),
                        ("Rust Programming Language", "https://www.rust-lang.org"),
                    ] {
                        let mut saved = TabItem::new(sid, t_url);
                        saved.title = t_title.to_string();
                        saved.is_pinned = true;
                        saved.pin_folder_id = Some(fid);
                        g.snapshot.tabs.push(saved);
                    }
                }
                // Prune any empty duplicate groups (e.g. legacy empty "Road Trip 0" entries)
                let occupied_groups: std::collections::HashSet<Uuid> =
                    g.snapshot.tabs.iter().filter_map(|t| t.group_id).collect();
                let mut seen_names: std::collections::HashSet<String> = std::collections::HashSet::new();
                g.snapshot.tab_groups.retain(|gr| {
                    let key = format!("{}:{}", gr.space_id.map(|s| s.to_string()).unwrap_or_default(), gr.name.to_ascii_lowercase());
                    if occupied_groups.contains(&gr.id) {
                        seen_names.insert(key);
                        true
                    } else {
                        seen_names.insert(key)
                    }
                });
                if !g.snapshot.tab_groups.iter().any(|gr| gr.name == "Road Trip" && (gr.space_id == Some(sid) || gr.space_id.is_none())) {
                    let mut grp = TabGroup::new("Road Trip");
                    grp.colour_hex = "#6366F1".to_string();
                    grp.space_id = Some(sid);
                    let gid = grp.id;
                    g.snapshot.tab_groups.push(grp);
                    for (title, url) in [
                        ("Adventure Journal #36", "https://www.adventure-journal.com"),
                        ("Airbnb San Diego, CA", "https://www.airbnb.com"),
                        ("Midcentury Home with Pool", "https://www.airbnb.com/rooms/demo"),
                    ] {
                        let mut t = TabItem::new(sid, url);
                        t.title = title.to_string();
                        t.group_id = Some(gid);
                        g.snapshot.tabs.push(t);
                    }
                }
                g.transient_toast = Some("Demo workspace items loaded into sidebar".to_string());
                drop(g);
                self.persist_snapshot();
                self.emit(HostCommand::SyncChromeUi);
            }
            "mute_tab" => {
                if let Some(id) = msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let muted = {
                        let mut g = self.inner.write().unwrap();
                        if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == id) {
                            t.is_muted = !t.is_muted;
                            t.is_muted
                        } else {
                            false
                        }
                    };
                    self.emit(HostCommand::SetTabMuted { tab_id: id, muted });
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "rename_tab" => {
                if let Some(id) = msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let name = msg.get("name").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
                    let mut g = self.inner.write().unwrap();
                    if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == id) {
                        t.custom_name = if name.is_empty() { None } else { Some(name) };
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "duplicate_tab" => {
                if let Some(id) = msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let u = self
                        .inner
                        .read()
                        .unwrap()
                        .snapshot
                        .tabs
                        .iter()
                        .find(|t| t.id == id)
                        .map(|t| (t.url.clone(), t.is_private, t.space_id));
                    if let Some((url, p, s)) = u {
                        self.open_or_navigate_tab(&url, true, p, false, Some(s));
                    }
                }
            }
            "sleep_tab" => {
                if let Some(id) = msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    self.sleep_tab_by_id(id);
                }
            }
            "select_space" | "switch_space" => {
                if let Some(id) = msg.get("spaceId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let mut g = self.inner.write().unwrap();
                    if g.snapshot.spaces.iter().any(|s| s.id == id) {
                        let prev = g.active_space_id;
                        if prev != id {
                            let cur_ai = std::mem::take(&mut g.ai_messages);
                            g.space_ai_messages.insert(prev, cur_ai);
                            g.ai_messages = g.space_ai_messages.get(&id).cloned().unwrap_or_default();
                        }
                        g.active_space_id = id;
                        if let Some(sp) = g.snapshot.spaces.iter().find(|s| s.id == id) {
                            g.active_profile_id = sp.profile_id;
                        }
                        let cur_in_space = g
                            .active_tab_id
                            .and_then(|aid| g.snapshot.tabs.iter().find(|t| t.id == aid && t.space_id == id))
                            .map(|t| t.id);
                        if cur_in_space.is_none() {
                            let recent_in_space = g
                                .recent_tab_history
                                .iter()
                                .copied()
                                .find(|tid| g.snapshot.tabs.iter().any(|t| t.id == *tid && t.space_id == id));
                            let existing = recent_in_space
                                .or_else(|| g.snapshot.tabs.iter().find(|t| t.space_id == id).map(|t| t.id));
                            g.active_tab_id = existing.or_else(|| {
                                let fresh = TabItem::new(id, "");
                                let fid = fresh.id;
                                g.snapshot.tabs.push(fresh);
                                Some(fid)
                            });
                        }
                        let aid = g.active_tab_id;
                        drop(g);
                        if let Some(tid) = aid {
                            self.select_tab(tid);
                        } else {
                            self.emit_layout_sync();
                            self.emit(HostCommand::SyncChromeUi);
                        }
                    }
                }
            }
            "swipe_space" => {
                let dir = msg.get("direction").and_then(|v| v.as_i64()).unwrap_or(1);
                let target = {
                    let g = self.inner.read().unwrap();
                    if g.snapshot.spaces.len() < 2 {
                        None
                    } else {
                        let idx = g.snapshot.spaces.iter().position(|s| s.id == g.active_space_id).unwrap_or(0) as isize;
                        let len = g.snapshot.spaces.len() as isize;
                        let next_idx = (idx + if dir < 0 { -1 } else { 1 }).rem_euclid(len) as usize;
                        Some(g.snapshot.spaces[next_idx].id)
                    }
                };
                if let Some(id) = target {
                    self.handle_webview_message(&json!({ "type": "select_space", "spaceId": id.to_string() }).to_string(), None);
                }
            }
            "create_space" => {
                let name = msg.get("name").and_then(|v| v.as_str()).unwrap_or("Space");
                let colour = msg.get("colourHex").and_then(|v| v.as_str()).unwrap_or("#DCE8F5");
                let shares = msg.get("sharesSignIns").and_then(|v| v.as_bool()).unwrap_or(true);
                let mut g = self.inner.write().unwrap();
                let mut sp = Space::new(g.active_profile_id, name);
                sp.colour_hex = colour.to_string();
                sp.shares_sign_ins = shares;
                let sid = sp.id;
                g.snapshot.spaces.push(sp);
                let tab = TabItem::new(sid, "");
                let tid = tab.id;
                g.snapshot.tabs.push(tab);
                g.active_space_id = sid;
                g.active_tab_id = Some(tid);
                drop(g);
                self.persist_snapshot();
                self.emit_layout_sync();
                self.emit(HostCommand::SyncChromeUi);
            }
            "update_space" => {
                if let Some(sid) = msg.get("spaceId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let mut g = self.inner.write().unwrap();
                    if let Some(sp) = g.snapshot.spaces.iter_mut().find(|s| s.id == sid) {
                        if let Some(n) = msg.get("name").and_then(|v| v.as_str()) {
                            sp.name = n.to_string();
                        }
                        if let Some(c) = msg.get("colourHex").and_then(|v| v.as_str()) {
                            sp.colour_hex = c.to_string();
                        }
                        if let Some(st) = msg.get("strength").and_then(|v| serde_json::from_value::<SpaceStrength>(v.clone()).ok()) {
                            sp.strength = st;
                        }
                        if let Some(lvl) = msg.get("contrastLevel").and_then(|v| v.as_u64()) {
                            let clamped = (lvl as u8).min(11);
                            sp.contrast_level = clamped;
                            sp.strength = if clamped <= 3 {
                                SpaceStrength::Subtle
                            } else if clamped <= 7 {
                                SpaceStrength::Rich
                            } else {
                                SpaceStrength::Vivid
                            };
                        }
                        if let Some(ht_val) = msg.get("homeTheme") {
                            if ht_val.is_null() || ht_val.as_str() == Some("") {
                                sp.home_theme = None;
                            } else if let Ok(ht) = serde_json::from_value::<HomeThemeKind>(ht_val.clone()) {
                                sp.home_theme = Some(ht);
                            }
                        }
                        if let Some(sh) = msg.get("sharesSignIns").and_then(|v| v.as_bool()) {
                            sp.shares_sign_ins = sh;
                        }
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "create_profile" => {
                let name = msg
                    .get("name")
                    .and_then(|v| v.as_str())
                    .unwrap_or("New Profile")
                    .trim();
                if !name.is_empty() {
                    self.persist_all();
                    let new_prof = Profile {
                        id: Uuid::new_v4(),
                        name: name.to_string(),
                        home_bookmark_folder: None,
                    };
                    let mut seed_snap = self.data_manager.load_profile_snapshot(new_prof.id);
                    if seed_snap.spaces.is_empty() {
                        seed_snap.spaces.push(Space::new(new_prof.id, "Personal"));
                    }
                    let seed_space_id = seed_snap.spaces[0].id;
                    self.data_manager.save_profile_snapshot(new_prof.id, &seed_snap);

                    let old_tabs: Vec<Uuid>;
                    {
                        let mut g = self.inner.write().unwrap();
                        old_tabs = g.snapshot.tabs.iter().map(|t| t.id).collect();
                        g.profiles.push(new_prof.clone());
                        g.active_profile_id = new_prof.id;
                        g.snapshot = seed_snap;
                        g.active_space_id = seed_space_id;
                        g.active_tab_id = None;
                        g.transient_toast = Some(format!("Switched to profile '{}'", new_prof.name));
                    }
                    for tid in old_tabs {
                        self.emit(HostCommand::CloseTabWebView { tab_id: tid });
                    }
                    self.persist_all();
                    self.emit_layout_sync();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "switch_profile" => {
                if let Some(pid) = msg
                    .get("profileId")
                    .and_then(|v| v.as_str())
                    .and_then(|s| Uuid::parse_str(s).ok())
                {
                    let already = self.inner.read().unwrap().active_profile_id == pid;
                    let exists = self.inner.read().unwrap().profiles.iter().any(|p| p.id == pid);
                    if exists && !already {
                        self.persist_all();
                        let next_snap = self.data_manager.load_profile_snapshot(pid);
                        let next_space = next_snap
                            .spaces
                            .first()
                            .map(|s| s.id)
                            .unwrap_or_else(Uuid::new_v4);
                        let next_active_tab = next_snap
                            .tabs
                            .iter()
                            .find(|t| t.space_id == next_space)
                            .or_else(|| next_snap.tabs.first())
                            .map(|t| t.id);
                        let next_tab_load = next_active_tab.and_then(|aid| {
                            next_snap.tabs.iter().find(|t| t.id == aid).cloned()
                        });

                        let old_tabs: Vec<Uuid>;
                        {
                            let mut g = self.inner.write().unwrap();
                            old_tabs = g.snapshot.tabs.iter().map(|t| t.id).collect();
                            g.active_profile_id = pid;
                            g.snapshot = next_snap;
                            g.active_space_id = next_space;
                            g.active_tab_id = next_active_tab;
                            let pname = g
                                .profiles
                                .iter()
                                .find(|p| p.id == pid)
                                .map(|p| p.name.clone())
                                .unwrap_or_else(|| "Profile".into());
                            g.transient_toast = Some(format!("Profile: {pname}"));
                        }
                        for tid in old_tabs {
                            self.emit(HostCommand::CloseTabWebView { tab_id: tid });
                        }
                        if let Some(t) = next_tab_load {
                            if Self::is_live_web_url(&t.url) && !t.is_sleeping {
                                self.emit(HostCommand::EnsureTabLoaded {
                                    tab_id: t.id,
                                    space_id: t.space_id,
                                    profile_id: pid,
                                    url: t.url,
                                    is_private: t.is_private,
                                    reload_from_origin: false,
                                });
                            }
                        }
                        self.emit_layout_sync();
                        self.emit(HostCommand::SyncChromeUi);
                    }
                }
            }
            "delete_profile" => {
                if let Some(pid) = msg
                    .get("profileId")
                    .and_then(|v| v.as_str())
                    .and_then(|s| Uuid::parse_str(s).ok())
                {
                    let (can_del, was_active, fallback_pid) = {
                        let g = self.inner.read().unwrap();
                        let len = g.profiles.len();
                        let was_act = g.active_profile_id == pid;
                        let fb = g.profiles.iter().find(|p| p.id != pid).map(|p| p.id);
                        (len > 1 && g.profiles.iter().any(|p| p.id == pid), was_act, fb)
                    };
                    if can_del {
                        if was_active {
                            if let Some(fb) = fallback_pid {
                                self.handle_webview_message(
                                    &json!({ "type": "switch_profile", "profileId": fb.to_string() }).to_string(),
                                    None,
                                );
                            }
                        }
                        self.inner.write().unwrap().profiles.retain(|p| p.id != pid);
                        self.data_manager.delete_profile_data(pid);
                        self.persist_all();
                        self.emit(HostCommand::SyncChromeUi);
                    }
                }
            }
            "delete_space" => {
                if let Some(sid) = msg.get("spaceId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let mut closed = Vec::new();
                    {
                        let mut g = self.inner.write().unwrap();
                        if g.snapshot.spaces.len() <= 1 {
                            return;
                        }
                        g.snapshot.spaces.retain(|s| s.id != sid);
                        for t in g.snapshot.tabs.iter().filter(|t| t.space_id == sid) {
                            closed.push(t.id);
                        }
                        g.snapshot.tabs.retain(|t| t.space_id != sid);
                        g.snapshot.pin_folders.retain(|f| f.space_id != sid);
                        let fallback_space = g.snapshot.spaces[0].id;
                        g.active_space_id = fallback_space;
                        g.active_tab_id = g
                            .snapshot
                            .tabs
                            .iter()
                            .find(|t| t.space_id == fallback_space)
                            .map(|t| t.id);
                    }
                    for id in closed {
                        self.emit(HostCommand::CloseTabWebView { tab_id: id });
                    }
                    self.persist_snapshot();
                    self.emit_layout_sync();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "create_group" => {
                let name = msg.get("name").and_then(|v| v.as_str()).unwrap_or("Group");
                let colour = msg.get("colourHex").and_then(|v| v.as_str()).unwrap_or("#6366F1");
                let parent_id = msg.get("parentId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok());
                let tab_ids: Vec<Uuid> = msg
                    .get("tabIds")
                    .and_then(|v| v.as_array())
                    .map(|arr| {
                        arr.iter()
                            .filter_map(|x| x.as_str().and_then(|s| Uuid::parse_str(s).ok()))
                            .collect()
                    })
                    .unwrap_or_default();
                let mut g = self.inner.write().unwrap();
                let mut grp = TabGroup::new(name);
                grp.colour_hex = colour.to_string();
                grp.parent_id = parent_id;
                grp.space_id = Some(g.active_space_id);
                let gid = grp.id;
                g.snapshot.tab_groups.push(grp);
                for t in &mut g.snapshot.tabs {
                    if tab_ids.contains(&t.id) {
                        t.group_id = Some(gid);
                    }
                }
                drop(g);
                self.persist_snapshot();
                self.emit(HostCommand::SyncChromeUi);
            }
            "nest_group" => {
                if let Some(gid) = msg.get("groupId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let parent_id = msg.get("parentId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok());
                    let mut g = self.inner.write().unwrap();
                    // Guard against cycle: ensure target parent is not `gid` or descendant of `gid`
                    let mut valid = parent_id != Some(gid);
                    let mut cur = parent_id;
                    let mut hops = 0;
                    while let Some(cid) = cur {
                        if !valid || hops > 32 {
                            valid = false;
                            break;
                        }
                        if cid == gid {
                            valid = false;
                            break;
                        }
                        cur = g.snapshot.tab_groups.iter().find(|gr| gr.id == cid).and_then(|gr| gr.parent_id);
                        hops += 1;
                    }
                    if valid {
                        if let Some(grp) = g.snapshot.tab_groups.iter_mut().find(|gr| gr.id == gid) {
                            grp.parent_id = parent_id;
                        }
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "delete_group" => {
                if let Some(gid) = msg.get("groupId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let mut g = self.inner.write().unwrap();
                    for t in &mut g.snapshot.tabs {
                        if t.group_id == Some(gid) {
                            t.group_id = None;
                        }
                    }
                    g.snapshot.tab_groups.retain(|gr| gr.id != gid && gr.parent_id != Some(gid));
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "move_tab_to_group" => {
                if let Some(tid) = msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let gid = msg.get("groupId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok());
                    let mut g = self.inner.write().unwrap();
                    if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == tid) {
                        t.group_id = gid;
                        t.is_pinned = false;
                        t.is_pin_row = false;
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "reorder_tab" => {
                if let Some(tid) = msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let target_id = msg.get("targetTabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok());
                    let after = msg.get("position").and_then(|v| v.as_str()) == Some("after");
                    let target_section = msg.get("targetSection").and_then(|v| v.as_str());
                    let mut g = self.inner.write().unwrap();
                    if let Some(src_idx) = g.snapshot.tabs.iter().position(|t| t.id == tid) {
                        let mut item = g.snapshot.tabs.remove(src_idx);
                        match target_section {
                            Some("fav") => {
                                item.is_pinned = true;
                                item.is_pin_row = false;
                                item.pin_folder_id = None;
                                item.group_id = None;
                            }
                            Some("pin") => {
                                item.is_pinned = true;
                                item.is_pin_row = true;
                                item.pin_folder_id = None;
                                item.group_id = None;
                            }
                            Some("open") => {
                                item.is_pinned = false;
                                item.is_pin_row = false;
                                item.pin_folder_id = None;
                                item.group_id = None;
                            }
                            _ => {}
                        }
                        if let Some(tgt_id) = target_id {
                            if let Some(tgt_idx) = g.snapshot.tabs.iter().position(|t| t.id == tgt_id) {
                                let tgt = &g.snapshot.tabs[tgt_idx];
                                if target_section.is_none() {
                                    item.is_pinned = tgt.is_pinned;
                                    item.is_pin_row = tgt.is_pin_row;
                                    item.group_id = tgt.group_id;
                                    item.pin_folder_id = tgt.pin_folder_id;
                                }
                                let insert_at = if after { (tgt_idx + 1).min(g.snapshot.tabs.len()) } else { tgt_idx };
                                g.snapshot.tabs.insert(insert_at, item);
                            } else {
                                g.snapshot.tabs.push(item);
                            }
                        } else {
                            g.snapshot.tabs.push(item);
                        }
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "stop_loading" => {
                let tid = msg
                    .get("tabId")
                    .and_then(|v| v.as_str())
                    .and_then(|s| Uuid::parse_str(s).ok())
                    .or_else(|| self.inner.read().unwrap().active_tab_id);
                if let Some(tab_id) = tid {
                    if let Some(t) = self.inner.write().unwrap().snapshot.tabs.iter_mut().find(|t| t.id == tab_id) {
                        t.is_loading = false;
                    }
                    self.emit(HostCommand::StopTabLoading { tab_id });
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "move_tab_to_space" => {
                if let (Some(tid), Some(sid)) = (
                    msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()),
                    msg.get("spaceId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()),
                ) {
                    let mut g = self.inner.write().unwrap();
                    let sp_info = g.snapshot.spaces.iter().find(|s| s.id == sid).map(|s| (s.name.clone(), s.colour_hex.clone()));
                    let mut host_moved = String::new();
                    if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == tid) {
                        t.space_id = sid;
                        t.group_id = None;
                        t.is_pinned = false;
                        if let Ok(parsed) = url::Url::parse(&t.url) {
                            if let Some(h) = parsed.host_str() {
                                host_moved = h.trim_start_matches("www.").to_string();
                            }
                        }
                    }
                    if !host_moved.is_empty() {
                        let already = g.settings.space_link_routes.iter().any(|r| r.site.eq_ignore_ascii_case(&host_moved) && r.space_id == sid);
                        if !already {
                            if let Some((sp_name, sp_col)) = sp_info {
                                g.suggested_link_rule = Some(json!({
                                    "site": host_moved,
                                    "spaceId": sid,
                                    "spaceName": sp_name,
                                    "colourHex": sp_col,
                                }));
                            }
                        }
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit_layout_sync();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "accept_rule_suggestion" => {
                let mut g = self.inner.write().unwrap();
                if let Some(sugg) = g.suggested_link_rule.take() {
                    if let (Some(site), Some(sid)) = (
                        sugg.get("site").and_then(|v| v.as_str()),
                        sugg.get("spaceId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()),
                    ) {
                        g.settings.space_link_routes.push(SpaceRoute {
                            site: site.to_string(),
                            space_id: sid,
                            match_mode: LinkMatchMode::Contains,
                        });
                        g.settings.send_links_to_space_enabled = true;
                        g.transient_toast = Some(format!("Link rule saved for {site}"));
                    }
                }
                drop(g);
                self.persist_settings();
                self.emit(HostCommand::SyncChromeUi);
            }
            "dismiss_rule_suggestion" => {
                self.inner.write().unwrap().suggested_link_rule = None;
                self.emit(HostCommand::SyncChromeUi);
            }
            "auto_organize_tabs" => {
                let palette = ["#6366F1", "#3B82F6", "#37B288", "#EC4899", "#EA580C"];
                let mut g = self.inner.write().unwrap();
                let sid = g.active_space_id;
                let mut buckets: std::collections::BTreeMap<String, Vec<Uuid>> = std::collections::BTreeMap::new();
                for t in &g.snapshot.tabs {
                    if t.space_id != sid || t.is_pinned || t.group_id.is_some() || t.url.is_empty() {
                        continue;
                    }
                    let label = url::Url::parse(&t.url)
                        .ok()
                        .and_then(|u| u.host_str().map(|h| h.trim_start_matches("www.").to_string()))
                        .map(|h| {
                            let lower = h.to_ascii_lowercase();
                            if lower.contains("github") { "Engineering · GitHub".to_string() }
                            else if lower.contains("figma") { "Design Review".to_string() }
                            else if lower.contains("notion") || lower.contains("docs.google") { "Specs & Docs".to_string() }
                            else if lower.contains("youtube") { "Watch & Media".to_string() }
                            else { h.split('.').next().unwrap_or("Tabs").to_uppercase() }
                        })
                        .unwrap_or_else(|| "Workspace".to_string());
                    buckets.entry(label).or_default().push(t.id);
                }
                let mut idx = 0usize;
                for (name, tids) in buckets {
                    if tids.len() >= 1 {
                        let existing_gid = g.snapshot.tab_groups.iter().find(|gr| gr.name == name && gr.space_id == Some(sid)).map(|gr| gr.id);
                        let gid = existing_gid.unwrap_or_else(|| {
                            let mut ng = TabGroup::new(&name);
                            ng.colour_hex = palette[idx % palette.len()].to_string();
                            ng.space_id = Some(sid);
                            let id = ng.id;
                            g.snapshot.tab_groups.push(ng);
                            idx += 1;
                            id
                        });
                        for t in &mut g.snapshot.tabs {
                            if tids.contains(&t.id) {
                                t.group_id = Some(gid);
                            }
                        }
                    }
                }
                g.transient_toast = Some("Organized tabs into topic groups".to_string());
                drop(g);
                self.persist_snapshot();
                self.emit(HostCommand::SyncChromeUi);
            }
            "add_meeting" => {
                let title = msg.get("title").and_then(|v| v.as_str()).unwrap_or("1:1 Sync").trim();
                let mins = msg.get("minutesFromNow").and_then(|v| v.as_i64()).unwrap_or(15).max(1);
                let call_url = msg.get("callUrl").and_then(|v| v.as_str()).unwrap_or("https://meet.google.com/").trim();
                let notes_url = msg.get("notesUrl").and_then(|v| v.as_str()).unwrap_or("https://docs.google.com/").trim();
                let agenda = msg.get("agenda").and_then(|v| v.as_str()).unwrap_or("").trim();
                let mut g = self.inner.write().unwrap();
                let m = MeetingItem {
                    id: Uuid::new_v4(),
                    space_id: g.active_space_id,
                    title: if title.is_empty() { "Team Sync".to_string() } else { title.to_string() },
                    start_utc: Utc::now() + Duration::minutes(mins),
                    call_url: call_url.to_string(),
                    notes_url: notes_url.to_string(),
                    agenda: agenda.to_string(),
                };
                g.snapshot.meetings.push(m);
                drop(g);
                self.persist_snapshot();
                self.emit(HostCommand::SyncChromeUi);
            }
            "remove_meeting" => {
                if let Some(id) = msg.get("meetingId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    self.inner.write().unwrap().snapshot.meetings.retain(|m| m.id != id);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "open_meeting_split" => {
                if let Some(id) = msg.get("meetingId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let found = self.inner.read().unwrap().snapshot.meetings.iter().find(|m| m.id == id).map(|m| (m.call_url.clone(), m.notes_url.clone(), m.space_id));
                    if let Some((call_u, notes_u, sid)) = found {
                        if !call_u.is_empty() {
                            self.open_or_navigate_tab(&call_u, true, false, false, Some(sid));
                            if !notes_u.is_empty() {
                                self.create_split_for_current(Some(&notes_u));
                            }
                        }
                    }
                }
            }
            "save_split_preset" => {
                let name = msg.get("name").and_then(|v| v.as_str()).unwrap_or("Focus Split").trim();
                let mut g = self.inner.write().unwrap();
                let sid = g.active_space_id;
                let active_split = g.active_tab_id
                    .and_then(|aid| g.snapshot.tabs.iter().find(|t| t.id == aid))
                    .and_then(|t| t.split_id)
                    .and_then(|spid| g.snapshot.splits.iter().find(|sp| sp.id == spid).cloned());
                let (urls, sizes) = if let Some(sp) = active_split {
                    let us: Vec<String> = sp.tab_ids.iter()
                        .filter_map(|tid| g.snapshot.tabs.iter().find(|t| t.id == *tid).map(|t| t.url.clone()))
                        .filter(|u| !u.is_empty())
                        .collect();
                    (us, sp.sizes)
                } else {
                    let us: Vec<String> = g.snapshot.tabs.iter().filter(|t| t.space_id == sid && !t.url.is_empty()).take(2).map(|t| t.url.clone()).collect();
                    (us, vec![0.5, 0.5])
                };
                if !urls.is_empty() {
                    g.snapshot.split_presets.push(SplitPreset {
                        id: Uuid::new_v4(),
                        space_id: sid,
                        name: if name.is_empty() { "Split Setup".to_string() } else { name.to_string() },
                        urls,
                        sizes,
                    });
                    g.transient_toast = Some("Saved Split Preset".to_string());
                }
                drop(g);
                self.persist_snapshot();
                self.emit(HostCommand::SyncChromeUi);
            }
            "open_split_preset" => {
                if let Some(pid) = msg.get("presetId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let found = self.inner.read().unwrap().snapshot.split_presets.iter().find(|p| p.id == pid).cloned();
                    if let Some(preset) = found {
                        if let Some(first) = preset.urls.first() {
                            self.open_or_navigate_tab(first, true, false, false, Some(preset.space_id));
                            for next_u in preset.urls.iter().skip(1) {
                                self.create_split_for_current(Some(next_u));
                            }
                        }
                    }
                }
            }
            "remove_split_preset" => {
                if let Some(pid) = msg.get("presetId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    self.inner.write().unwrap().snapshot.split_presets.retain(|p| p.id != pid);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "generate_deck" => {
                let topic = msg.get("topic").and_then(|v| v.as_str()).unwrap_or("").trim();
                let mut g = self.inner.write().unwrap();
                let sid = g.active_space_id;
                let sp = g.snapshot.spaces.iter().find(|s| s.id == sid).cloned();
                let sp_name = sp.as_ref().map(|s| s.name.clone()).unwrap_or_else(|| "Workspace".to_string());
                let accent = sp.as_ref().map(|s| s.colour_hex.clone()).unwrap_or_else(|| "#6366F1".to_string());
                let tab_bullets: Vec<String> = g.snapshot.tabs.iter()
                    .filter(|t| t.space_id == sid && !t.url.is_empty())
                    .take(5)
                    .map(|t| format!("{} — {}", t.display_title(), t.url))
                    .collect();
                let deck_title = if topic.is_empty() { format!("{sp_name} Context Brief") } else { topic.to_string() };
                let slides = vec![
                    DeckSlide {
                        title: deck_title.clone(),
                        bullets: vec![
                            format!("Generated from {} workspace context", sp_name),
                            format!("{} active sources & tabs synthesized", tab_bullets.len().max(1)),
                        ],
                        note: "Title slide ready to present".to_string(),
                    },
                    DeckSlide {
                        title: "Context & Sources".to_string(),
                        bullets: if tab_bullets.is_empty() {
                            vec!["Core workspace goals & active references".to_string(), "Open additional tabs to enrich live context".to_string()]
                        } else {
                            tab_bullets.clone()
                        },
                        note: "Pulled directly from open workspace tabs".to_string(),
                    },
                    DeckSlide {
                        title: "Key Insights & Focus".to_string(),
                        bullets: vec![
                            format!("Align stakeholders on {} milestones", deck_title),
                            "Consolidate scattered specs, PRs, and notes into one flow".to_string(),
                            "Keep decisions actionable with side-by-side Split review".to_string(),
                        ],
                        note: "Executive narrative".to_string(),
                    },
                    DeckSlide {
                        title: "Execution & Timeline".to_string(),
                        bullets: vec![
                            "Phase 1 — Review source docs & resolve open blockers".to_string(),
                            "Phase 2 — Align in upcoming 1:1 / team sync".to_string(),
                            "Phase 3 — Ship verified deliverable".to_string(),
                        ],
                        note: "Structured action plan".to_string(),
                    },
                    DeckSlide {
                        title: "Next Steps".to_string(),
                        bullets: vec![
                            "Assign owners for follow-up actions".to_string(),
                            "Save recurring split layout for next check-in".to_string(),
                        ],
                        note: "Closing takeaway".to_string(),
                    },
                ];
                let deck = PresentationDeck {
                    id: Uuid::new_v4(),
                    space_id: sid,
                    title: deck_title,
                    subtitle: format!("{sp_name} · BrexSearch Deck"),
                    accent_hex: accent,
                    slides,
                    created_utc: Utc::now(),
                };
                g.snapshot.decks.insert(0, deck);
                drop(g);
                self.persist_snapshot();
                self.emit(HostCommand::SyncChromeUi);
            }
            "delete_deck" => {
                if let Some(did) = msg.get("deckId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    self.inner.write().unwrap().snapshot.decks.retain(|d| d.id != did);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "update_deck" => {
                if let Some(did) = msg.get("deckId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let mut g = self.inner.write().unwrap();
                    if let Some(dk) = g.snapshot.decks.iter_mut().find(|d| d.id == did) {
                        if let Some(hex) = msg.get("accentHex").and_then(|v| v.as_str()) {
                            dk.accent_hex = hex.to_string();
                        }
                        if let Some(add_slide) = msg.get("addSlide").and_then(|v| v.as_bool()) {
                            if add_slide {
                                let num = dk.slides.len() + 1;
                                dk.slides.push(DeckSlide {
                                    title: format!("Slide {num} — Key Point"),
                                    bullets: vec![
                                        "Add key insight or decision".to_string(),
                                        "Attach supporting workspace link".to_string(),
                                    ],
                                    note: "Speaker note".to_string(),
                                });
                            }
                        }
                        if let Some(idx) = msg.get("slideIndex").and_then(|v| v.as_u64()).map(|n| n as usize) {
                            if let Some(sl) = dk.slides.get_mut(idx) {
                                if let Some(t) = msg.get("title").and_then(|v| v.as_str()) {
                                    sl.title = t.to_string();
                                }
                                if let Some(note) = msg.get("note").and_then(|v| v.as_str()) {
                                    sl.note = note.to_string();
                                }
                                if let Some(arr) = msg.get("bullets").and_then(|v| v.as_array()) {
                                    let clean: Vec<String> = arr
                                        .iter()
                                        .filter_map(|x| x.as_str())
                                        .map(|s| s.trim().to_string())
                                        .filter(|s| !s.is_empty())
                                        .collect();
                                    if !clean.is_empty() {
                                        sl.bullets = clean;
                                    }
                                }
                            }
                        }
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "update_group" => {
                if let Some(gid) = msg.get("groupId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let mut g = self.inner.write().unwrap();
                    if let Some(grp) = g.snapshot.tab_groups.iter_mut().find(|gr| gr.id == gid) {
                        if let Some(n) = msg.get("name").and_then(|v| v.as_str()) {
                            grp.name = n.to_string();
                        }
                        if let Some(c) = msg.get("colourHex").and_then(|v| v.as_str()) {
                            grp.colour_hex = c.to_string();
                        }
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "toggle_group" => {
                if let Some(gid) = msg.get("groupId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let mut g = self.inner.write().unwrap();
                    if let Some(grp) = g.snapshot.tab_groups.iter_mut().find(|gr| gr.id == gid) {
                        grp.collapsed = !grp.collapsed;
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "create_split" => {
                let u = msg.get("url").and_then(|v| v.as_str());
                self.create_split_for_current(u);
            }
            "resize_split" => {
                if let (Some(sid), Some(sizes)) = (
                    msg.get("splitId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()),
                    msg.get("sizes").and_then(|v| v.as_array()),
                ) {
                    let parsed: Vec<f64> = sizes
                        .iter()
                        .filter_map(|x| x.as_f64())
                        .filter(|v| v.is_finite() && *v > 0.0)
                        .collect();
                    let mut updated = false;
                    {
                        let mut g = self.inner.write().unwrap();
                        if let Some(sp) = g.snapshot.splits.iter_mut().find(|s| s.id == sid) {
                            if parsed.len() == sp.tab_ids.len() {
                                let raw_sum: f64 = parsed.iter().sum();
                                if raw_sum > 0.0 {
                                    let clamped: Vec<f64> = parsed
                                        .iter()
                                        .map(|v| (v / raw_sum).max(0.10))
                                        .collect();
                                    let norm_sum: f64 = clamped.iter().sum();
                                    sp.sizes = clamped.into_iter().map(|v| v / norm_sum).collect();
                                    updated = true;
                                }
                            }
                        }
                    }
                    if updated {
                        self.persist_snapshot();
                        self.emit(HostCommand::SyncChromeUi);
                        self.emit_layout_sync();
                    }
                }
            }
            "close_split_pane" => {
                if let Some(tid) = msg.get("tabId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let is_pinned = {
                        let g = self.inner.read().unwrap();
                        g.snapshot.tabs.iter().find(|t| t.id == tid).map(|t| t.is_pinned).unwrap_or(false)
                    };
                    if is_pinned {
                        self.unload_pinned_tab(tid);
                    } else {
                        self.close_tab(tid);
                    }
                }
            }
            "create_pin_folder" | "add_live_folder" => {
                let name = msg.get("name").and_then(|v| v.as_str()).unwrap_or("Folder");
                let feed_url = msg.get("feedUrl").and_then(|v| v.as_str()).map(str::to_string);
                let folder_id = {
                    let mut g = self.inner.write().unwrap();
                    let mut pf = PinFolder::new(g.active_space_id, name);
                    pf.feed_url = feed_url.clone();
                    let id = pf.id;
                    g.snapshot.pin_folders.push(pf);
                    id
                };
                self.persist_snapshot();
                self.emit(HostCommand::SyncChromeUi);
                if feed_url.is_some() {
                    self.refresh_live_folder_async(folder_id);
                }
            }
            "toggle_pin_folder" => {
                if let Some(fid) = msg.get("folderId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let mut g = self.inner.write().unwrap();
                    if let Some(pf) = g.snapshot.pin_folders.iter_mut().find(|f| f.id == fid) {
                        pf.collapsed = !pf.collapsed;
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "refresh_live_folder" => {
                if let Some(fid) = msg.get("folderId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    self.refresh_live_folder_async(fid);
                }
            }
            "delete_pin_folder" => {
                if let Some(fid) = msg.get("folderId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let mut g = self.inner.write().unwrap();
                    g.snapshot.tabs.retain(|t| t.pin_folder_id != Some(fid));
                    g.snapshot.pin_folders.retain(|f| f.id != fid);
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "save_to_read_later" => {
                let mut g = self.inner.write().unwrap();
                let sid = g.active_space_id;
                let active_copy = g
                    .active_tab_id
                    .and_then(|aid| g.snapshot.tabs.iter().find(|t| t.id == aid))
                    .map(|t| (t.url.clone(), t.display_title().to_string()));
                let url = msg
                    .get("url")
                    .and_then(|v| v.as_str())
                    .map(str::to_string)
                    .or_else(|| active_copy.as_ref().map(|x| x.0.clone()))
                    .unwrap_or_default();
                let title = msg
                    .get("title")
                    .and_then(|v| v.as_str())
                    .map(str::to_string)
                    .or_else(|| active_copy.as_ref().map(|x| x.1.clone()))
                    .unwrap_or_else(|| "Saved Link".to_string());

                if !url.trim().is_empty() {
                    let fid = if let Some(existing) = g
                        .snapshot
                        .pin_folders
                        .iter_mut()
                        .find(|f| f.space_id == sid && f.name == "Read Later")
                    {
                        existing.collapsed = false;
                        existing.id
                    } else {
                        let mut pf = PinFolder::new(sid, "Read Later");
                        pf.collapsed = false;
                        let id = pf.id;
                        g.snapshot.pin_folders.push(pf);
                        id
                    };
                    if !g
                        .snapshot
                        .tabs
                        .iter()
                        .any(|t| t.pin_folder_id == Some(fid) && t.url == url)
                    {
                        let mut item = TabItem::new(sid, &url);
                        item.title = title;
                        item.is_pinned = true;
                        item.pin_folder_id = Some(fid);
                        g.snapshot.tabs.push(item);
                    }
                    g.transient_toast = Some("Saved to Read Later folder".to_string());
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "bookmark_toggle" => {
                let (url, title) = {
                    let g = self.inner.read().unwrap();
                    let active = g
                        .active_tab_id
                        .and_then(|id| g.snapshot.tabs.iter().find(|t| t.id == id));
                    (
                        msg.get("url")
                            .and_then(|v| v.as_str())
                            .map(str::to_string)
                            .unwrap_or_else(|| active.map(|t| t.url.clone()).unwrap_or_default()),
                        msg.get("title")
                            .and_then(|v| v.as_str())
                            .map(str::to_string)
                            .unwrap_or_else(|| active.map(|t| t.display_title().to_string()).unwrap_or_default()),
                    )
                };
                if Self::is_live_web_url(&url) {
                    let mut g = self.inner.write().unwrap();
                    if !Self::remove_bookmark_by_url(&mut g.snapshot.bookmarks, &url) {
                        g.snapshot.bookmarks.children.push(BookmarkNode::link(
                            if title.is_empty() { url.clone() } else { title },
                            url,
                        ));
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "bookmark_add_folder" => {
                let title = msg.get("title").and_then(|v| v.as_str()).unwrap_or("New Folder");
                self.inner.write().unwrap().snapshot.bookmarks.children.push(BookmarkNode::folder(title));
                self.persist_snapshot();
                self.emit(HostCommand::SyncChromeUi);
            }
            "bookmark_delete" => {
                if let Some(id) = msg.get("id").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    Self::remove_bookmark_by_id(&mut self.inner.write().unwrap().snapshot.bookmarks, id);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "history_delete" => {
                if let Some(key) = msg.get("key").and_then(|v| v.as_str()) {
                    self.inner.write().unwrap().snapshot.history.retain(|h| h.key != key);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "history_clear" => {
                self.inner.write().unwrap().snapshot.history.clear();
                self.persist_snapshot();
                self.emit(HostCommand::SyncChromeUi);
            }
            "restore_archive_tab" => {
                if let Some(id) = msg.get("id").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let found = {
                        let mut g = self.inner.write().unwrap();
                        let pos = g.snapshot.archive.iter().position(|a| a.id == id);
                        pos.map(|i| g.snapshot.archive.remove(i))
                    };
                    if let Some(a) = found {
                        self.open_or_navigate_tab(&a.url, true, false, false, Some(a.space_id));
                    }
                }
            }
            "update_settings" => {
                if let Some(patch) = msg.get("patch").and_then(|v| v.as_object()) {
                    let mut g = self.inner.write().unwrap();
                    let prev_hide_edge = g.settings.sidebar_hides_until_edge;
                    if let Ok(mut cur_val) = serde_json::to_value(&g.settings) {
                        if let Some(cur_obj) = cur_val.as_object_mut() {
                            for (k, v) in patch {
                                cur_obj.insert(k.clone(), v.clone());
                            }
                            if let Ok(updated) = serde_json::from_value::<AppSettings>(cur_val) {
                                g.settings = updated;
                            }
                        }
                    }
                    if g.settings.sidebar_hides_until_edge != prev_hide_edge {
                        g.sidebar_folded = g.settings.sidebar_hides_until_edge;
                        g.sidebar_revealed = false;
                    }
                    if patch
                        .get("darkenLightPages")
                        .and_then(|v| v.as_bool())
                        .unwrap_or(false)
                    {
                        g.dusk_paused = false;
                    }
                    drop(g);
                    self.persist_settings();
                    self.emit_layout_sync();
                    self.emit(HostCommand::ApplyDuskAllTabs);
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "apply_arc_preset" => {
                let mut g = self.inner.write().unwrap();
                let snap = g.settings.apply_arc_setup_preset();
                g.arc_setup_snapshot = Some(snap);
                drop(g);
                self.persist_settings();
                self.emit_layout_sync();
                self.emit(HostCommand::SyncChromeUi);
            }
            "undo_arc_preset" => {
                let mut g = self.inner.write().unwrap();
                if let Some(snap) = g.arc_setup_snapshot.take() {
                    g.settings.restore_arc_setup_snapshot(&snap);
                }
                drop(g);
                self.persist_settings();
                self.emit_layout_sync();
                self.emit(HostCommand::SyncChromeUi);
            }
            "set_shortcut" => {
                if let (Some(id), Some(combo)) = (
                    msg.get("commandId").and_then(|v| v.as_str()),
                    msg.get("shortcut").and_then(|v| v.as_str()),
                ) {
                    let mut g = self.inner.write().unwrap();
                    if combo.trim().is_empty() {
                        g.shortcut_overrides.remove(id);
                    } else {
                        g.shortcut_overrides.insert(id.to_string(), combo.to_string());
                    }
                    drop(g);
                    self.persist_all();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "add_keyword" => {
                if let (Some(kw), Some(tpl)) = (
                    msg.get("keyword").and_then(|v| v.as_str()),
                    msg.get("template").and_then(|v| v.as_str()),
                ) {
                    self.inner.write().unwrap().keywords.push(KeywordShortcut {
                        id: Uuid::new_v4(),
                        keyword: kw.trim().to_string(),
                        template: tpl.trim().to_string(),
                    });
                    self.persist_all();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "remove_keyword" => {
                if let Some(id) = msg.get("id").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    self.inner.write().unwrap().keywords.retain(|k| k.id != id);
                    self.persist_all();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "add_space_route" => {
                if let (Some(site), Some(sid)) = (
                    msg.get("site").and_then(|v| v.as_str()),
                    msg.get("spaceId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()),
                ) {
                    let mode = msg
                        .get("matchMode")
                        .and_then(|v| serde_json::from_value::<LinkMatchMode>(v.clone()).ok())
                        .unwrap_or_default();
                    self.inner.write().unwrap().settings.space_link_routes.push(SpaceRoute {
                        site: site.trim().to_string(),
                        space_id: sid,
                        match_mode: mode,
                    });
                    self.persist_settings();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "save_link_rules" => {
                if let Some(arr) = msg.get("rules").and_then(|v| v.as_array()) {
                    let mut next = Vec::new();
                    for item in arr {
                        let site = item.get("site").and_then(|v| v.as_str()).unwrap_or("").trim();
                        if site.is_empty() {
                            continue;
                        }
                        if let Some(sid) = item.get("spaceId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                            let mode = item
                                .get("matchMode")
                                .and_then(|v| serde_json::from_value::<LinkMatchMode>(v.clone()).ok())
                                .unwrap_or_default();
                            next.push(SpaceRoute {
                                site: site.to_string(),
                                space_id: sid,
                                match_mode: mode,
                            });
                        }
                    }
                    let mut g = self.inner.write().unwrap();
                    g.settings.space_link_routes = next;
                    g.settings.send_links_to_space_enabled = true;
                    drop(g);
                    self.persist_settings();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "remove_space_route" => {
                if let Some(site) = msg.get("site").and_then(|v| v.as_str()) {
                    self.inner
                        .write()
                        .unwrap()
                        .settings
                        .space_link_routes
                        .retain(|r| !r.site.eq_ignore_ascii_case(site));
                    self.persist_settings();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "toggle_shield_host" => {
                if let Some(host) = msg.get("host").and_then(|v| v.as_str()) {
                    let mut g = self.inner.write().unwrap();
                    if let Some(pos) = g
                        .settings
                        .shield_disabled_hosts
                        .iter()
                        .position(|h| h.eq_ignore_ascii_case(host))
                    {
                        g.settings.shield_disabled_hosts.remove(pos);
                    } else {
                        g.settings.shield_disabled_hosts.push(host.to_string());
                    }
                    drop(g);
                    self.persist_settings();
                    if let Some(tid) = self.inner.read().unwrap().active_tab_id {
                        self.emit(HostCommand::TabReload {
                            tab_id: tid,
                            ignore_cache: false,
                        });
                    }
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "toggle_dusk_host" => {
                if let Some(host) = msg.get("host").and_then(|v| v.as_str()) {
                    let mut g = self.inner.write().unwrap();
                    if let Some(pos) = g
                        .settings
                        .dusk_disabled_hosts
                        .iter()
                        .position(|h| h.eq_ignore_ascii_case(host))
                    {
                        g.settings.dusk_disabled_hosts.remove(pos);
                    } else {
                        g.settings.dusk_disabled_hosts.push(host.to_string());
                    }
                    drop(g);
                    self.persist_settings();
                    self.emit(HostCommand::ApplyDuskAllTabs);
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "save_site_style" => {
                if let (Some(host), Some(css)) = (
                    msg.get("host").and_then(|v| v.as_str()),
                    msg.get("css").and_then(|v| v.as_str()),
                ) {
                    let enabled = msg.get("enabled").and_then(|v| v.as_bool()).unwrap_or(true);
                    let mut g = self.inner.write().unwrap();
                    if let Some(st) = g.snapshot.site_styles.iter_mut().find(|s| s.host.eq_ignore_ascii_case(host)) {
                        st.css = css.to_string();
                        st.enabled = enabled;
                    } else {
                        g.snapshot.site_styles.push(SiteStyle {
                            host: host.to_string(),
                            css: css.to_string(),
                            enabled,
                        });
                    }
                    let tid = g.active_tab_id;
                    drop(g);
                    self.persist_snapshot();
                    if let Some(id) = tid {
                        let js = format!(
                            "(()=>{{let el=document.getElementById('__search-user-style')||(()=>{{\nlet s=document.createElement('style');s.id='__search-user-style';(document.head||document.documentElement).appendChild(s);return s;}})();el.textContent={};}})();",
                            serde_json::to_string(if enabled { css } else { "" }).unwrap_or_default()
                        );
                        self.emit(HostCommand::ExecuteTabScript { tab_id: id, script: js });
                    }
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "remove_veil_rule" => {
                if let Some(id) = msg.get("id").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    self.inner.write().unwrap().snapshot.veil_rules.retain(|r| r.id != id);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "update_permission" => {
                if let Some(origin) = msg.get("origin").and_then(|v| v.as_str()) {
                    let kind = msg.get("kind").and_then(|v| v.as_str()).unwrap_or("");
                    let choice: PermissionChoice = msg
                        .get("choice")
                        .and_then(|v| serde_json::from_value(v.clone()).ok())
                        .unwrap_or(PermissionChoice::Ask);
                    let mut g = self.inner.write().unwrap();
                    let rec = if let Some(existing) = g
                        .snapshot
                        .site_permissions
                        .iter_mut()
                        .find(|p| p.origin.eq_ignore_ascii_case(origin))
                    {
                        existing
                    } else {
                        g.snapshot.site_permissions.push(SitePermissionRecord::new(origin));
                        g.snapshot.site_permissions.last_mut().unwrap()
                    };
                    match kind {
                        "camera" => rec.camera = choice,
                        "microphone" => rec.microphone = choice,
                        "location" => rec.location = choice,
                        "notifications" => rec.notifications = choice,
                        "popups" => rec.popups = choice,
                        _ => {}
                    }
                    drop(g);
                    self.persist_snapshot();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "save_credential" => {
                if let (Some(h), Some(u), Some(p)) = (
                    msg.get("host").and_then(|v| v.as_str()),
                    msg.get("username").and_then(|v| v.as_str()),
                    msg.get("password").and_then(|v| v.as_str()),
                ) {
                    self.vault.save_or_update_credential(h, u, p);
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "delete_credential" => {
                if let Some(id) = msg.get("id").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    self.vault.remove_credential(id);
                    self.inner.write().unwrap().revealed_credentials.remove(&id);
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "reveal_credential" => {
                if let Some(id) = msg.get("id").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let require_hello = self.inner.read().unwrap().settings.ask_windows_hello_before_filling;
                    let allow = if require_hello && WindowsHelloService::is_available() {
                        WindowsHelloService::request_verification("BrexSearch wants to view a saved password.").verified
                    } else {
                        true
                    };
                    if allow {
                        if let Some(rec) = self.vault.get_all_credentials().into_iter().find(|c| c.id == id) {
                            self.inner.write().unwrap().revealed_credentials.insert(id, rec.password);
                        }
                    } else {
                        self.inner.write().unwrap().transient_toast = Some("Windows Hello verification canceled.".into());
                    }
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "save_contact_card" => {
                if let Some(card_v) = msg.get("card") {
                    if let Ok(card) = serde_json::from_value::<UserContactCard>(card_v.clone()) {
                        self.inner.write().unwrap().contact_card = card;
                        self.persist_all();
                        self.emit(HostCommand::SyncChromeUi);
                    }
                }
            }
            "save_ai_key" => {
                let raw_prov = msg.get("provider").and_then(|v| v.as_str()).unwrap_or("");
                let parsed_prov = msg
                    .get("provider")
                    .and_then(|v| serde_json::from_value::<AiProviderKind>(v.clone()).ok())
                    .or_else(|| match raw_prov.trim().to_ascii_lowercase().as_str() {
                        "local" => Some(AiProviderKind::Local),
                        "anthropic" | "claude" => Some(AiProviderKind::Anthropic),
                        "openai" => Some(AiProviderKind::OpenAi),
                        "gemini" | "google" => Some(AiProviderKind::Gemini),
                        "openrouter" => Some(AiProviderKind::OpenRouter),
                        "ollama" => Some(AiProviderKind::Ollama),
                        "lmstudio" | "lm_studio" => Some(AiProviderKind::LmStudio),
                        _ => None,
                    });
                let key_opt = msg.get("apiKey").or_else(|| msg.get("key")).and_then(|v| v.as_str());
                if let (Some(provider), Some(key)) = (parsed_prov, key_opt) {
                    let trimmed = key.trim().trim_matches(|c| c == '"' || c == '\'');
                    match self.vault.set_ai_key(
                        provider,
                        if trimmed.is_empty() { None } else { Some(trimmed) },
                    ) {
                        Ok(()) => {
                            self.inner.write().unwrap().transient_toast = Some(if trimmed.is_empty() {
                                format!("Cleared API key for {}", provider.display_name())
                            } else {
                                format!("{} API key saved encrypted in DPAPI vault", provider.display_name())
                            });
                        }
                        Err(e) => {
                            self.inner.write().unwrap().transient_toast = Some(format!(
                                "Failed to save {} key: {e}",
                                provider.display_name()
                            ));
                        }
                    }
                    self.emit(HostCommand::SyncChromeUi);
                } else {
                    self.inner.write().unwrap().transient_toast =
                        Some("Could not save API key: invalid AI provider selected.".to_string());
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "remove_ai_key" => {
                if let Some(provider_v) = msg.get("provider") {
                    if let Ok(provider) = serde_json::from_value::<AiProviderKind>(provider_v.clone()) {
                        match self.vault.set_ai_key(provider, None) {
                            Ok(()) => {
                                self.inner.write().unwrap().transient_toast =
                                    Some(format!("Cleared API key for {}", provider.display_name()));
                            }
                            Err(e) => {
                                self.inner.write().unwrap().transient_toast =
                                    Some(format!("Failed to clear {} key: {e}", provider.display_name()));
                            }
                        }
                        self.emit(HostCommand::SyncChromeUi);
                    }
                }
            }
            "set_ai_model" => {
                let prov = msg
                    .get("provider")
                    .and_then(|v| serde_json::from_value::<AiProviderKind>(v.clone()).ok())
                    .unwrap_or_else(|| self.inner.read().unwrap().settings.ai_provider);
                let model = msg
                    .get("model")
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .unwrap_or("");
                {
                    let mut g = self.inner.write().unwrap();
                    if model.is_empty() {
                        g.settings.ai_selected_models.remove(prov.camel_name());
                        g.settings.ai_selected_models.remove(prov.key_name());
                    } else {
                        g.settings
                            .ai_selected_models
                            .insert(prov.camel_name().to_string(), model.to_string());
                    }
                }
                self.persist_settings();
                self.emit(HostCommand::SyncChromeUi);
            }
            "test_ai_connection" => {
                let (prov, model, local_ep) = {
                    let g = self.inner.read().unwrap();
                    let p = msg
                        .get("provider")
                        .and_then(|v| serde_json::from_value::<AiProviderKind>(v.clone()).ok())
                        .unwrap_or(g.settings.ai_provider);
                    let m = g
                        .settings
                        .ai_selected_models
                        .get(p.camel_name())
                        .or_else(|| g.settings.ai_selected_models.get(p.key_name()))
                        .filter(|s| !s.trim().is_empty())
                        .cloned()
                        .unwrap_or_else(|| AiClient::get_default_model(p).to_string());
                    (p, m, g.settings.local_ai_server_url.clone())
                };
                let api_key = self.vault.get_ai_key(prov);
                {
                    let mut g = self.inner.write().unwrap();
                    g.transient_toast = Some(format!("Testing {} connection...", prov.display_name()));
                }
                self.emit(HostCommand::SyncChromeUi);
                let this = Arc::clone(self);
                tokio::spawn(async move {
                    let res = this
                        .ai_client
                        .test_connection(prov, api_key.as_deref(), &model, Some(&local_ep))
                        .await;
                    let msg_txt = match res {
                        Ok(ok) => ok,
                        Err(e) => format!("AI check failed: {e}"),
                    };
                    this.inner.write().unwrap().transient_toast = Some(msg_txt);
                    this.emit(HostCommand::SyncChromeUi);
                });
            }
            "ai_send" | "ai_summarize" => {
                let summarize = msg_type == "ai_summarize";
                let q = msg.get("prompt").and_then(|v| v.as_str()).unwrap_or("").to_string();
                self.start_ai_turn(q, summarize);
            }
            "ai_clear" => {
                let mut g = self.inner.write().unwrap();
                g.ai_messages.clear();
                let sid = g.active_space_id;
                g.space_ai_messages.remove(&sid);
                g.ai_stream_buffer.clear();
                g.ai_streaming = false;
                drop(g);
                self.emit(HostCommand::SyncChromeUi);
            }
            "open_peek" => {
                if let Some(u) = msg.get("url").and_then(|v| v.as_str()) {
                    let mut g = self.inner.write().unwrap();
                    g.peek_url = Some(u.to_string());
                    g.peek_title = u.to_string();
                    g.modal_open = Some("peek".to_string());
                    drop(g);
                    self.emit_layout_sync();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "close_peek" => {
                let mut g = self.inner.write().unwrap();
                g.peek_url = None;
                g.peek_title.clear();
                if g.modal_open.as_deref() == Some("peek") {
                    g.modal_open = None;
                }
                drop(g);
                self.emit_layout_sync();
                self.emit(HostCommand::SyncChromeUi);
            }
            "promote_peek" => {
                let u = {
                    let mut g = self.inner.write().unwrap();
                    let u = g.peek_url.take();
                    g.peek_title.clear();
                    if g.modal_open.as_deref() == Some("peek") {
                        g.modal_open = None;
                    }
                    u
                };
                if let Some(url) = u {
                    self.open_or_navigate_tab(&url, true, false, false, None);
                }
            }
            "open_side_panel" => {
                let target = msg.get("url").and_then(|v| v.as_str()).unwrap_or("ai://assistant");
                let live_tab = {
                    let mut g = self.inner.write().unwrap();
                    g.settings.show_side_panel = true;
                    g.settings.ai_enabled = true;
                    g.settings.side_panel_current_url = Some(target.to_string());
                    g.active_tab_id.filter(|aid| {
                        g.snapshot
                            .tabs
                            .iter()
                            .find(|t| t.id == *aid)
                            .map(|t| Self::is_live_web_url(&t.url))
                            .unwrap_or(false)
                    })
                };
                if let Some(tid) = live_tab {
                    self.emit(HostCommand::RefreshAiPageContext { tab_id: tid });
                }
                self.persist_settings();
                self.emit_layout_sync();
                self.emit(HostCommand::SyncChromeUi);
            }
            "close_side_panel" => {
                self.inner.write().unwrap().settings.show_side_panel = false;
                self.persist_settings();
                self.emit_layout_sync();
                self.emit(HostCommand::SyncChromeUi);
            }
            "open_little_window" => {
                let u = msg.get("url").and_then(|v| v.as_str()).unwrap_or("https://www.google.com");
                self.emit(HostCommand::OpenLittleWindow {
                    url: u.to_string(),
                    title: "BrexSearch Little Window".to_string(),
                });
            }
            "open_float_video" => {
                let (u, t) = {
                    let g = self.inner.read().unwrap();
                    let tab = g.active_tab_id.and_then(|id| g.snapshot.tabs.iter().find(|t| t.id == id));
                    (
                        tab.map(|x| x.url.clone()).unwrap_or_default(),
                        tab.map(|x| x.display_title().to_string()).unwrap_or_else(|| "Floating Video".to_string()),
                    )
                };
                if Self::is_live_web_url(&u) {
                    self.emit(HostCommand::OpenFloatWindow { url: u, title: t });
                }
            }
            "import_preview" => {
                if let (Some(b_name), Some(p_id)) = (
                    msg.get("browserName").and_then(|v| v.as_str()),
                    msg.get("profileId").and_then(|v| v.as_str()),
                ) {
                    let mut g = self.inner.write().unwrap();
                    if let Some(src) = g.detected_browsers.iter().find(|b| b.name == b_name).cloned() {
                        if let Some(prof) = src.profiles.iter().find(|p| p.id == p_id).cloned() {
                            g.import_preview_cache = Some(self.importer.preview_profile(&src, &prof));
                        }
                    }
                    drop(g);
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "import_execute" => {
                if let (Some(b_name), Some(p_id)) = (
                    msg.get("browserName").and_then(|v| v.as_str()),
                    msg.get("profileId").and_then(|v| v.as_str()),
                ) {
                    let want_b = msg.get("bookmarks").and_then(|v| v.as_bool()).unwrap_or(true);
                    let want_h = msg.get("history").and_then(|v| v.as_bool()).unwrap_or(true);
                    let want_p = msg.get("passwords").and_then(|v| v.as_bool()).unwrap_or(false);
                    let want_s = msg.get("spaces").and_then(|v| v.as_bool()).unwrap_or(false);
                    let pair = {
                        let g = self.inner.read().unwrap();
                        let src = g.detected_browsers.iter().find(|b| b.name == b_name).cloned();
                        let prof = src.as_ref().and_then(|s| s.profiles.iter().find(|p| p.id == p_id).cloned());
                        (src, prof, g.active_profile_id)
                    };
                    if let (Some(src), Some(prof), pid) = pair {
                        let res = self.importer.import_from_browser(&src, &prof, pid, want_b, want_h, want_p, want_s);
                        self.apply_import_result(res);
                    }
                }
            }
            "import_file" => {
                if let Some(path) = rfd::FileDialog::new()
                    .add_filter("Browser Exports", &["html", "htm", "csv", "json", "zip", "jsonlz4"])
                    .pick_file()
                {
                    let pid = self.inner.read().unwrap().active_profile_id;
                    let res = self.importer.import_from_file(&path, pid);
                    self.apply_import_result(res);
                }
            }
            "export_bookmarks" => {
                if let Some(path) = rfd::FileDialog::new()
                    .set_file_name("bookmarks.html")
                    .add_filter("Netscape Bookmarks HTML", &["html"])
                    .save_file()
                {
                    let html = {
                        let g = self.inner.read().unwrap();
                        NetscapeBookmarksCodec::export_bookmarks_html(&g.snapshot.bookmarks)
                    };
                    let _ = std::fs::write(path, html);
                }
            }
            "export_passwords" => {
                if let Some(path) = rfd::FileDialog::new()
                    .set_file_name("passwords.csv")
                    .add_filter("CSV", &["csv"])
                    .save_file()
                {
                    let creds = self.vault.get_all_credentials();
                    let csv = PasswordCsvCodec::export(&creds);
                    let _ = std::fs::write(path, csv);
                }
            }
            "export_spaces" => {
                if let Some(path) = rfd::FileDialog::new()
                    .set_file_name("brexsearch-spaces.json")
                    .add_filter("JSON", &["json"])
                    .save_file()
                {
                    let bundle = {
                        let g = self.inner.read().unwrap();
                        let profile = g.profiles.iter().find(|p| p.id == g.active_profile_id).cloned().unwrap_or_default();
                        SpacesExportBundle {
                            version: 1,
                            exported_utc: Utc::now(),
                            profiles: vec![SpacesExportProfile {
                                profile,
                                spaces: g.snapshot.spaces.clone(),
                                folders: g.snapshot.pin_folders.clone(),
                                tabs: g.snapshot.tabs.iter().filter(|t| t.is_pinned).cloned().collect(),
                            }],
                        }
                    };
                    if let Ok(json) = serde_json::to_string_pretty(&bundle) {
                        let _ = std::fs::write(path, json);
                    }
                }
            }
            "install_extension_store" => {
                if let Some(link) = msg.get("urlOrId").and_then(|v| v.as_str()) {
                    let link = link.to_string();
                    let this = Arc::clone(self);
                    tokio::spawn(async move {
                        match this.extensions_svc.install_from_chrome_web_store(&link).await {
                            Ok(ext) => {
                                let name = ext.name.clone();
                                let mut g = this.inner.write().unwrap();
                                g.extensions.retain(|e| e.id != ext.id);
                                g.extensions.push(ext);
                                g.transient_toast = Some(format!("Installed {name}"));
                                drop(g);
                                this.persist_all();
                                this.emit(HostCommand::SyncChromeUi);
                            }
                            Err(e) => {
                                this.inner.write().unwrap().transient_toast = Some(format!("{e}"));
                                this.emit(HostCommand::SyncChromeUi);
                            }
                        }
                    });
                }
            }
            "load_unpacked_extension" => {
                if let Some(folder) = rfd::FileDialog::new().pick_folder() {
                    match self.extensions_svc.load_unpacked(&folder, None, false) {
                        Ok(ext) => {
                            let name = ext.name.clone();
                            let mut g = self.inner.write().unwrap();
                            g.extensions.push(ext);
                            g.transient_toast = Some(format!("Loaded {name}"));
                            drop(g);
                            self.persist_all();
                        }
                        Err(e) => {
                            self.inner.write().unwrap().transient_toast = Some(format!("{e}"));
                        }
                    }
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "toggle_extension" => {
                if let Some(id) = msg.get("id").and_then(|v| v.as_str()) {
                    let mut g = self.inner.write().unwrap();
                    if let Some(e) = g.extensions.iter_mut().find(|x| x.id == id) {
                        e.enabled = !e.enabled;
                    }
                    drop(g);
                    self.persist_all();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "set_extension_access" => {
                if let Some(id) = msg.get("id").and_then(|v| v.as_str()) {
                    let mode: SiteAccessMode = msg
                        .get("mode")
                        .and_then(|v| serde_json::from_value(v.clone()).ok())
                        .unwrap_or(SiteAccessMode::All);
                    let mut g = self.inner.write().unwrap();
                    if let Some(e) = g.extensions.iter_mut().find(|x| x.id == id) {
                        e.site_access_mode = mode;
                    }
                    drop(g);
                    self.persist_all();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "remove_extension" => {
                if let Some(id) = msg.get("id").and_then(|v| v.as_str()) {
                    self.inner.write().unwrap().extensions.retain(|e| e.id != id);
                    self.persist_all();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "respond_agent_consent" => {
                if let Some(req_id) = msg.get("requestId").and_then(|v| v.as_str()).and_then(|s| Uuid::parse_str(s).ok()) {
                    let decision = match msg.get("decision").and_then(|v| v.as_str()).unwrap_or("deny") {
                        "always" => AgentConsentDecision::AlwaysAllow,
                        "once" => AgentConsentDecision::AllowOnce,
                        _ => AgentConsentDecision::Deny,
                    };
                    let can_see = msg.get("canSeeOpenTabs").and_then(|v| v.as_bool()).unwrap_or(false);
                    self.inner.write().unwrap().consent_queue.retain(|c| c.request_id != req_id);
                    if let Some(tx) = self.consent_waiters.lock().unwrap().remove(&req_id) {
                        let _ = tx.send(AgentConsentPromptResult {
                            decision,
                            can_see_open_tabs: can_see,
                        });
                    }
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "revoke_agent" => {
                if let Some(path) = msg.get("executablePath").and_then(|v| v.as_str()) {
                    self.vault.forget_agent(path);
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "choose_downloads_folder" => {
                if let Some(folder) = rfd::FileDialog::new().pick_folder() {
                    self.inner.write().unwrap().settings.downloads_folder =
                        folder.to_string_lossy().into_owned();
                    self.persist_settings();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "choose_sync_folder" => {
                if let Some(folder) = rfd::FileDialog::new().pick_folder() {
                    {
                        let mut g = self.inner.write().unwrap();
                        g.settings.folder_sync_path = Some(folder.to_string_lossy().into_owned());
                        g.settings.folder_sync_enabled = true;
                    }
                    self.persist_settings();
                    self.sync_now();
                }
            }
            "sync_now" => self.sync_now(),
            "check_updates" => self.check_updates_async_with_feedback(true),
            "install_update" => self.install_update_async(),
            "dismiss_update_banner" => {
                let mut g = self.inner.write().unwrap();
                if let Some(rel) = g.latest_release.as_ref() {
                    g.settings.update_hidden_build = Some(rel.version.clone());
                }
                drop(g);
                self.persist_settings();
                self.emit(HostCommand::SyncChromeUi);
            }
            "set_default_browser" => {
                let exe = std::env::current_exe()
                    .ok()
                    .map(|p| p.to_string_lossy().into_owned());
                ProtocolRegistrationService::open_default_apps_settings(exe.as_deref());
                *self.default_browser_cache.write().unwrap() = (
                    ProtocolRegistrationService::is_default_http_browser(),
                    std::time::Instant::now(),
                );
                self.emit(HostCommand::SyncChromeUi);
            }
            "trigger_command" => {
                if let Some(id) = msg.get("commandId").and_then(|v| v.as_str()) {
                    self.execute_command(id);
                }
            }
            "find_in_page" => {
                let q = msg.get("query").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let forward = msg.get("forward").and_then(|v| v.as_bool()).unwrap_or(true);
                let reset = msg.get("reset").and_then(|v| v.as_bool()).unwrap_or(false);
                let tid = {
                    let mut g = self.inner.write().unwrap();
                    g.find_query = q.clone();
                    g.active_tab_id
                };
                if let Some(tab_id) = tid {
                    self.emit(HostCommand::FindInPage {
                        tab_id,
                        query: q,
                        forward,
                        reset,
                    });
                }
            }
            "close_find_bar" => {
                let mut g = self.inner.write().unwrap();
                g.find_bar_open = false;
                g.find_query.clear();
                let tid = g.active_tab_id;
                drop(g);
                if let Some(tab_id) = tid {
                    self.emit(HostCommand::FindInPage {
                        tab_id,
                        query: String::new(),
                        forward: true,
                        reset: true,
                    });
                }
                self.emit(HostCommand::SyncChromeUi);
            }
            "toggle_sidebar_fold" => {
                self.toggle_sidebar_action();
            }
            "set_sidebar_revealed" => {
                let revealed = msg.get("revealed").and_then(|v| v.as_bool()).unwrap_or(false);
                let mut g = self.inner.write().unwrap();
                if g.sidebar_revealed != revealed {
                    g.sidebar_revealed = revealed;
                    drop(g);
                    self.emit_layout_sync();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "toggle_curtain" => {
                let (active, tid) = {
                    let mut g = self.inner.write().unwrap();
                    g.curtain_active = !g.curtain_active;
                    (g.curtain_active, g.active_tab_id)
                };
                if let Some(tab_id) = tid {
                    let js = if active {
                        "window.__search?.startCurtain?.(false);"
                    } else {
                        "window.__search?.stopCurtain?.();"
                    };
                    self.emit(HostCommand::ExecuteTabScript {
                        tab_id,
                        script: js.to_string(),
                    });
                }
                self.emit(HostCommand::SyncChromeUi);
            }
            "capture_screenshot" => {
                if let Some(tid) = self.inner.read().unwrap().active_tab_id {
                    self.emit(HostCommand::CaptureTabScreenshot { tab_id: tid });
                }
            }
            "translate_page" => {
                let (tid, lang) = {
                    let g = self.inner.read().unwrap();
                    let req_lang = msg
                        .get("targetLang")
                        .and_then(|v| v.as_str())
                        .map(str::to_string)
                        .unwrap_or_else(|| g.settings.translate_target_language.clone());
                    (g.active_tab_id, req_lang)
                };
                if let Some(tab_id) = tid {
                    self.emit(HostCommand::TranslateTab {
                        tab_id,
                        target_lang: lang,
                    });
                }
            }
            "clear_toast" => {
                self.inner.write().unwrap().transient_toast = None;
                self.emit(HostCommand::SyncChromeUi);
            }
            "dismiss_tab_error" => {
                let target = msg
                    .get("tabId")
                    .and_then(|v| v.as_str())
                    .and_then(|s| Uuid::parse_str(s).ok())
                    .or(source_tab_id)
                    .or_else(|| self.inner.read().unwrap().active_tab_id);
                if let Some(tid) = target {
                    if let Some(t) = self.inner.write().unwrap().snapshot.tabs.iter_mut().find(|t| t.id == tid) {
                        t.load_error = None;
                    }
                    self.emit_layout_sync();
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "window_cmd" => {
                let act = msg.get("action").and_then(|v| v.as_str()).unwrap_or("");
                let cmd = match act {
                    "minimize" => WindowCmd::Minimize,
                    "maximize" => WindowCmd::MaximizeRestore,
                    "close" => WindowCmd::Close,
                    "drag" => WindowCmd::DragMove,
                    "fullscreen" => WindowCmd::ToggleFullscreen,
                    _ => return,
                };
                self.emit(HostCommand::WindowAction(cmd));
            }
            "window_resize" => {
                let edge = msg.get("edge").and_then(|v| v.as_str()).unwrap_or("");
                let ht: isize = match edge {
                    "left" => 10,        // HTLEFT
                    "right" => 11,       // HTRIGHT
                    "top" => 12,         // HTTOP
                    "topLeft" => 13,     // HTTOPLEFT
                    "topRight" => 14,    // HTTOPRIGHT
                    "bottom" => 15,      // HTBOTTOM
                    "bottomLeft" => 16,  // HTBOTTOMLEFT
                    "bottomRight" => 17, // HTBOTTOMRIGHT
                    _ => return,
                };
                self.emit(HostCommand::WindowAction(WindowCmd::DragResize(ht)));
            }
            "quit_confirmed" => {
                self.persist_all();
                self.emit(HostCommand::QuitApplication);
            }
            _ => {}
        }
    }

    pub fn execute_command(self: &Arc<Self>, command_id: &str) {
        let active_tab = self.inner.read().unwrap().active_tab_id;
        match command_id {
            "app.settings" => {
                self.open_or_navigate_tab("search://settings", true, false, false, None);
            }
            "app.passwords" => {
                self.open_or_navigate_tab("search://passwords", true, false, false, None);
            }
            "about.notes" => {
                self.open_or_navigate_tab("search://whatsnew", true, false, false, None);
            }
            "app.quit" => {
                let confirm = self.inner.read().unwrap().settings.confirm_before_quitting;
                if confirm {
                    self.inner.write().unwrap().modal_open = Some("quit".to_string());
                    self.emit_layout_sync();
                    self.emit(HostCommand::SyncChromeUi);
                } else {
                    self.persist_all();
                    self.emit(HostCommand::QuitApplication);
                }
            }
            "file.newTab" => {
                if self.inner.read().unwrap().settings.new_tab_opens_omnibox {
                    self.emit(HostCommand::PushChromeJson(json!({
                        "type": "ui_action",
                        "action": "open_omnibox",
                        "newTab": true,
                    })));
                } else {
                    self.open_or_navigate_tab("", true, false, false, None);
                }
            }
            "file.newPrivateTab" => {
                self.open_or_navigate_tab("", true, true, false, None);
            }
            "file.openFile" => self.emit(HostCommand::ShowOpenFileDialog),
            "file.closeTab" => {
                if let Some(tid) = active_tab {
                    let is_pinned = {
                        let g = self.inner.read().unwrap();
                        g.snapshot.tabs.iter().find(|t| t.id == tid).map(|t| t.is_pinned).unwrap_or(false)
                    };
                    if is_pinned {
                        self.unload_pinned_tab(tid);
                    } else {
                        self.close_tab(tid);
                    }
                }
            }
            "file.reopen" => self.reopen_closed_tab(),
            "file.exportPDF" => {
                if let Some(tid) = active_tab {
                    if let Some(path) = rfd::FileDialog::new()
                        .set_file_name("page.pdf")
                        .add_filter("PDF", &["pdf"])
                        .save_file()
                    {
                        self.emit(HostCommand::ExportTabPdf {
                            tab_id: tid,
                            dest_path: path.to_string_lossy().into_owned(),
                        });
                    }
                }
            }
            "file.print" => {
                if let Some(tid) = active_tab {
                    self.emit(HostCommand::PrintTab { tab_id: tid });
                }
            }
            "file.import" => {
                self.open_or_navigate_tab("search://importing", true, false, false, None);
            }
            "edit.copyCleanLink" | "tabs.copyAddress" => {
                let clean = {
                    let g = self.inner.read().unwrap();
                    active_tab
                        .and_then(|id| g.snapshot.tabs.iter().find(|t| t.id == id))
                        .map(|t| ClickTrackerStripper::strip(&t.url))
                        .unwrap_or_default()
                };
                if !clean.is_empty() {
                    let mut g = self.inner.write().unwrap();
                    g.transient_toast = Some(format!("Copied: {clean}"));
                }
                self.emit(HostCommand::SyncChromeUi);
            }
            "edit.find" => {
                self.inner.write().unwrap().find_bar_open = true;
                self.emit_layout_sync();
                self.emit(HostCommand::FocusChrome);
                self.emit(HostCommand::SyncChromeUi);
            }
            "edit.findNext" => {
                if let Some(tid) = active_tab {
                    let q = self.inner.read().unwrap().find_query.clone();
                    self.emit(HostCommand::FindInPage {
                        tab_id: tid,
                        query: q,
                        forward: true,
                        reset: false,
                    });
                }
            }
            "edit.findPrevious" => {
                if let Some(tid) = active_tab {
                    let q = self.inner.read().unwrap().find_query.clone();
                    self.emit(HostCommand::FindInPage {
                        tab_id: tid,
                        query: q,
                        forward: false,
                        reset: false,
                    });
                }
            }
            "view.reload" => {
                if let Some(tid) = active_tab {
                    self.emit(HostCommand::TabReload {
                        tab_id: tid,
                        ignore_cache: false,
                    });
                }
            }
            "view.reloadOrigin" => {
                if let Some(tid) = active_tab {
                    self.emit(HostCommand::TabReload {
                        tab_id: tid,
                        ignore_cache: true,
                    });
                }
            }
            "view.back" => {
                if let Some(tid) = active_tab {
                    self.emit(HostCommand::TabGoBack { tab_id: tid });
                }
            }
            "view.forward" => {
                if let Some(tid) = active_tab {
                    self.emit(HostCommand::TabGoForward { tab_id: tid });
                }
            }
            "view.zoomIn" => {
                if let Some(tid) = active_tab {
                    let z = {
                        let mut zm = self.tab_zoom_levels.write().unwrap();
                        let next = (*zm.get(&tid).unwrap_or(&1.0) + 0.1).min(3.0);
                        zm.insert(tid, next);
                        next
                    };
                    self.emit(HostCommand::SetTabZoom { tab_id: tid, zoom: z });
                }
            }
            "view.zoomOut" => {
                if let Some(tid) = active_tab {
                    let z = {
                        let mut zm = self.tab_zoom_levels.write().unwrap();
                        let next = (*zm.get(&tid).unwrap_or(&1.0) - 0.1).max(0.3);
                        zm.insert(tid, next);
                        next
                    };
                    self.emit(HostCommand::SetTabZoom { tab_id: tid, zoom: z });
                }
            }
            "view.actualSize" => {
                if let Some(tid) = active_tab {
                    self.tab_zoom_levels.write().unwrap().insert(tid, 1.0);
                    self.emit(HostCommand::SetTabZoom { tab_id: tid, zoom: 1.0 });
                }
            }
            "view.sidebar" => {
                self.toggle_sidebar_action();
            }
            "view.sitePanel" => {
                let mut g = self.inner.write().unwrap();
                g.settings.show_side_panel = !g.settings.show_side_panel;
                if g.settings.show_side_panel && g.settings.side_panel_current_url.is_none() {
                    g.settings.side_panel_current_url = Some("ai://assistant".to_string());
                }
                drop(g);
                self.persist_settings();
                self.emit_layout_sync();
                self.emit(HostCommand::SyncChromeUi);
            }
            "view.reader" => {
                if let Some(tid) = active_tab {
                    let on = {
                        let mut g = self.inner.write().unwrap();
                        if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == tid) {
                            t.is_reader_mode = !t.is_reader_mode;
                            t.is_reader_mode
                        } else {
                            false
                        }
                    };
                    let js = if on {
                        "(()=>{const a=window.__search?.extractArticle?.();if(a&&!document.getElementById('__search-reader-wrap')){const w=document.createElement('div');w.id='__search-reader-wrap';w.style.cssText='position:fixed;inset:0;z-index:2147483600;overflow:auto;background:#faf8f5;color:#1b1d22;padding:56px 24px 96px;font:18px/1.75 Georgia,serif;';const inner=document.createElement('article');inner.style.cssText='max-width:680px;margin:0 auto;';const h=document.createElement('h1');h.textContent=a.title||document.title;h.style.cssText='font-size:32px;line-height:1.2;margin-bottom:20px;';inner.appendChild(h);for(const line of (a.text||'').split(/\\n+/)){if(!line.trim())continue;const p=document.createElement('p');p.textContent=line;p.style.margin='0 0 16px';inner.appendChild(p);}w.appendChild(inner);document.body.appendChild(w);}})();"
                    } else {
                        "document.getElementById('__search-reader-wrap')?.remove();"
                    };
                    self.emit(HostCommand::ExecuteTabScript {
                        tab_id: tid,
                        script: js.to_string(),
                    });
                    self.emit(HostCommand::SyncChromeUi);
                }
            }
            "view.summarize" => {
                {
                    let mut g = self.inner.write().unwrap();
                    g.settings.show_side_panel = true;
                    g.settings.side_panel_current_url = Some("ai://assistant".to_string());
                }
                self.emit_layout_sync();
                self.start_ai_turn(String::new(), true);
            }
            "view.ask" => {
                {
                    let mut g = self.inner.write().unwrap();
                    g.settings.show_side_panel = true;
                    g.settings.side_panel_current_url = Some("ai://assistant".to_string());
                }
                self.emit_layout_sync();
                self.emit(HostCommand::SyncChromeUi);
            }
            "view.float" => {
                let u = {
                    let g = self.inner.read().unwrap();
                    active_tab
                        .and_then(|id| g.snapshot.tabs.iter().find(|t| t.id == id))
                        .map(|t| (t.url.clone(), t.display_title().to_string()))
                };
                if let Some((url, title)) = u {
                    if Self::is_live_web_url(&url) {
                        self.emit(HostCommand::OpenFloatWindow { url, title });
                    }
                }
            }
            "view.dusk" => {
                let host = {
                    let g = self.inner.read().unwrap();
                    active_tab
                        .and_then(|id| g.snapshot.tabs.iter().find(|t| t.id == id))
                        .and_then(|t| url::Url::parse(&t.url).ok())
                        .and_then(|u| u.host_str().map(str::to_string))
                };
                let mut g = self.inner.write().unwrap();
                if !g.settings.darken_light_pages || g.dusk_paused {
                    g.settings.darken_light_pages = true;
                    g.dusk_paused = false;
                    if let Some(h) = host {
                        g.settings
                            .dusk_disabled_hosts
                            .retain(|x| !x.eq_ignore_ascii_case(&h));
                    }
                } else if let Some(h) = host {
                    if let Some(pos) = g
                        .settings
                        .dusk_disabled_hosts
                        .iter()
                        .position(|x| x.eq_ignore_ascii_case(&h))
                    {
                        g.settings.dusk_disabled_hosts.remove(pos);
                    } else {
                        g.settings.dusk_disabled_hosts.push(h);
                    }
                } else {
                    g.settings.darken_light_pages = false;
                }
                drop(g);
                self.persist_settings();
                self.emit(HostCommand::ApplyDuskAllTabs);
                self.emit(HostCommand::SyncChromeUi);
            }
            "view.duskPause" => {
                self.inner.write().unwrap().dusk_paused = !self.inner.read().unwrap().dusk_paused;
                self.emit(HostCommand::ApplyDuskAllTabs);
                self.emit(HostCommand::SyncChromeUi);
            }
            "view.inspector" => {
                if let Some(tid) = active_tab {
                    self.emit(HostCommand::OpenDevTools {
                        tab_id: tid,
                        open_console: false,
                    });
                }
            }
            "view.console" => {
                if let Some(tid) = active_tab {
                    self.emit(HostCommand::OpenDevTools {
                        tab_id: tid,
                        open_console: true,
                    });
                }
            }
            "view.foldGroups" => {
                for grp in &mut self.inner.write().unwrap().snapshot.tab_groups {
                    grp.collapsed = true;
                }
                self.persist_snapshot();
                self.emit(HostCommand::SyncChromeUi);
            }
            "view.unfoldGroups" => {
                for grp in &mut self.inner.write().unwrap().snapshot.tab_groups {
                    grp.collapsed = false;
                }
                self.persist_snapshot();
                self.emit(HostCommand::SyncChromeUi);
            }
            "view.fullScreen" => {
                self.emit(HostCommand::WindowAction(WindowCmd::ToggleFullscreen));
            }
            "tabs.next" | "tabs.previous" => {
                let forward = command_id == "tabs.next";
                let next_id = {
                    let g = self.inner.read().unwrap();
                    let list: Vec<Uuid> = g
                        .snapshot
                        .tabs
                        .iter()
                        .filter(|t| t.space_id == g.active_space_id)
                        .map(|t| t.id)
                        .collect();
                    if list.len() < 2 {
                        None
                    } else {
                        let cur = g
                            .active_tab_id
                            .and_then(|aid| list.iter().position(|id| *id == aid))
                            .unwrap_or(0);
                        let idx = if forward {
                            (cur + 1) % list.len()
                        } else {
                            (cur + list.len() - 1) % list.len()
                        };
                        Some(list[idx])
                    }
                };
                if let Some(id) = next_id {
                    self.select_tab(id);
                }
            }
            "tabs.recent" => {
                let recent = {
                    let g = self.inner.read().unwrap();
                    g.recent_tab_history.get(1).copied()
                };
                if let Some(id) = recent {
                    self.select_tab(id);
                }
            }
            "tabs.split" => self.create_split_for_current(None),
            "tabs.sleep" => {
                if let Some(tid) = active_tab {
                    self.sleep_tab_by_id(tid);
                }
            }
            "tabs.focusLeftPane" | "tabs.focusRightPane" | "tabs.focusOtherPane" => {
                let forward = command_id != "tabs.focusLeftPane";
                let next = {
                    let g = self.inner.read().unwrap();
                    g.active_tab_id
                        .and_then(|aid| g.snapshot.tabs.iter().find(|t| t.id == aid))
                        .and_then(|t| t.split_id)
                        .and_then(|sid| g.snapshot.splits.iter().find(|s| s.id == sid))
                        .and_then(|sp| {
                            if sp.tab_ids.len() < 2 {
                                return None;
                            }
                            let cur = sp
                                .focused_tab_id
                                .and_then(|fid| sp.tab_ids.iter().position(|x| *x == fid))
                                .unwrap_or(0);
                            let idx = if forward {
                                (cur + 1) % sp.tab_ids.len()
                            } else {
                                (cur + sp.tab_ids.len() - 1) % sp.tab_ids.len()
                            };
                            Some(sp.tab_ids[idx])
                        })
                };
                if let Some(tid) = next {
                    self.select_tab(tid);
                }
            }
            _ => {}
        }
    }

    pub fn sleep_tab_by_id(&self, tab_id: Uuid) {
        let now = Utc::now();
        let (switch_to, reason) = {
            let mut g = self.inner.write().unwrap();
            let is_active = g.active_tab_id == Some(tab_id);
            let Some(tab) = g.snapshot.tabs.iter().find(|t| t.id == tab_id).cloned() else {
                return;
            };
            if tab.is_sleeping {
                return;
            }
            if tab.url.trim().is_empty() || tab.url.starts_with("search://") {
                return;
            }
            if tab.is_playing_audio {
                (None, Some("Stays awake: playing sound"))
            } else if tab.has_unsaved_draft {
                (None, Some("Stays awake: holding unsaved draft"))
            } else if tab.keep_awake {
                (None, Some("Stays awake: kept awake"))
            } else {
                let next_active = if is_active {
                    let cur_space = g.active_space_id;
                    g.recent_tab_history
                        .iter()
                        .copied()
                        .find(|id| *id != tab_id && g.snapshot.tabs.iter().any(|t| t.id == *id && t.space_id == cur_space))
                        .or_else(|| {
                            g.snapshot
                                .tabs
                                .iter()
                                .find(|t| t.id != tab_id && t.space_id == cur_space)
                                .map(|t| t.id)
                        })
                } else {
                    None
                };
                if is_active && next_active.is_none() {
                    (None, Some("Stays awake: only tab in space"))
                } else {
                    if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == tab_id) {
                        t.is_sleeping = true;
                    }
                    if let Some(next_id) = next_active {
                        g.active_tab_id = Some(next_id);
                        Self::touch_recent(&mut g.recent_tab_history, next_id);
                    }
                    (next_active, None)
                }
            }
        };

        if let Some(msg) = reason {
            self.inner.write().unwrap().transient_toast = Some(msg.to_string());
            self.emit(HostCommand::SyncChromeUi);
            return;
        }
        self.sleeping_since.write().unwrap().insert(tab_id, now);
        self.emit(HostCommand::TrySuspendTab { tab_id });
        if let Some(next_id) = switch_to {
            self.select_tab(next_id);
        } else {
            self.emit_layout_sync();
            self.emit(HostCommand::SyncChromeUi);
        }
    }

    pub fn run_lifecycle_maintenance(&self) {
        let now = Utc::now();
        let on_battery = PowerSessionMonitor::is_on_battery();
        let (to_sleep, to_archive) = {
            let g = self.inner.read().unwrap();
            let s = TabLifecyclePolicy::find_tabs_to_sleep(
                &g.snapshot.tabs,
                g.active_tab_id,
                &g.settings,
                on_battery,
                now,
            );
            let a = TabLifecyclePolicy::find_tabs_to_archive(
                &g.snapshot.tabs,
                g.active_tab_id,
                &g.settings,
                now,
            );
            (s, a)
        };

        if !to_sleep.is_empty() {
            {
                let mut g = self.inner.write().unwrap();
                for t in &mut g.snapshot.tabs {
                    if to_sleep.contains(&t.id) {
                        t.is_sleeping = true;
                    }
                }
            }
            {
                let mut ss = self.sleeping_since.write().unwrap();
                for &id in &to_sleep {
                    ss.entry(id).or_insert(now);
                }
            }
            for id in to_sleep {
                self.emit(HostCommand::TrySuspendTab { tab_id: id });
            }
        }

        // Deep-sleep reclamation: close Chromium renderer process for tabs sleeping > 15m (or > 8 on battery)
        let deep_sleep_mins = if on_battery { 8 } else { 15 };
        let to_discard: Vec<Uuid> = {
            let ss = self.sleeping_since.read().unwrap();
            ss.iter()
                .filter(|(_, &since)| (now - since).num_minutes() >= deep_sleep_mins)
                .map(|(&id, _)| id)
                .collect()
        };
        if !to_discard.is_empty() {
            let mut ss = self.sleeping_since.write().unwrap();
            for id in to_discard {
                ss.remove(&id);
                self.emit(HostCommand::DiscardTabWebView { tab_id: id });
            }
        }

        for id in to_archive {
            self.close_tab(id);
        }
        self.emit(HostCommand::SyncChromeUi);
    }

    fn refresh_live_folder_async(self: &Arc<Self>, folder_id: Uuid) {
        let folder = {
            let g = self.inner.read().unwrap();
            g.snapshot.pin_folders.iter().find(|f| f.id == folder_id).cloned()
        };
        let Some(mut folder) = folder else {
            return;
        };
        let this = Arc::clone(self);
        tokio::spawn(async move {
            if this.feed_poller.refresh_folder(&mut folder).await {
                {
                    let mut g = this.inner.write().unwrap();
                    if let Some(target) = g.snapshot.pin_folders.iter_mut().find(|f| f.id == folder_id) {
                        *target = folder;
                    }
                }
                this.persist_snapshot();
                this.emit(HostCommand::SyncChromeUi);
            }
        });
    }

    fn apply_import_result(&self, res: brex_data::importers::ImportResult) {
        let mut g = self.inner.write().unwrap();
        if let Some(bm) = res.imported_bookmarks {
            for child in bm.children {
                g.snapshot.bookmarks.children.push(child);
            }
        }
        for hv in res.imported_history {
            if g.snapshot.history.iter().all(|e| e.key != hv.key) {
                g.snapshot.history.push(hv);
            }
        }
        for sp in res.imported_spaces {
            if g.snapshot.spaces.iter().all(|s| s.id != sp.id) {
                g.snapshot.spaces.push(sp);
            }
        }
        for pf in res.imported_pin_folders {
            if g.snapshot.pin_folders.iter().all(|f| f.id != pf.id) {
                g.snapshot.pin_folders.push(pf);
            }
        }
        for t in res.imported_tabs {
            g.snapshot.tabs.push(t);
        }
        if !res.imported_credentials.is_empty() {
            self.vault.import_credentials(&res.imported_credentials);
        }
        g.transient_toast = Some(if res.warnings.is_empty() {
            "Import complete!".to_string()
        } else {
            res.warnings.join(" ")
        });
        drop(g);
        self.persist_all();
        self.emit(HostCommand::SyncChromeUi);
    }

    fn start_ai_turn(self: &Arc<Self>, prompt: String, summarize: bool) {
        let (provider, mut model, has_custom_model, local_ep, active_live_tab, mut page_text, mut history) = {
            let mut g = self.inner.write().unwrap();
            if g.ai_streaming {
                return;
            }
            if !summarize && prompt.trim().is_empty() {
                return;
            }
            let prov = g.settings.ai_provider;
            let custom_m = g
                .settings
                .ai_selected_models
                .get(prov.camel_name())
                .or_else(|| g.settings.ai_selected_models.get(prov.key_name()))
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty());
            let has_custom = custom_m.is_some();
            let model = custom_m.unwrap_or_else(|| AiClient::get_default_model(prov).to_string());
            let local_ep = g.settings.local_ai_server_url.clone();

            let active_live = g.active_tab_id.filter(|aid| {
                g.snapshot
                    .tabs
                    .iter()
                    .find(|t| t.id == *aid)
                    .map(|t| Self::is_live_web_url(&t.url))
                    .unwrap_or(false)
            });

            let page_text = g
                .active_tab_id
                .and_then(|id| g.last_page_snapshots.get(&id))
                .map(|(_, _, text)| text.clone())
                .unwrap_or_else(|| g.ai_page_text.clone());

            g.ai_page_injection_warning =
                PromptInjectionDetector::contains_injection_attempt(&page_text);
            let display_q = if summarize {
                "Summarize this page".to_string()
            } else {
                prompt.clone()
            };
            g.ai_messages.push(AiChatMessage {
                role: "user".to_string(),
                content: display_q,
            });
            g.ai_streaming = true;
            g.ai_stream_buffer.clear();
            (
                prov,
                model,
                has_custom,
                local_ep,
                active_live,
                page_text,
                g.ai_messages.clone(),
            )
        };

        self.emit(HostCommand::SyncChromeUi);
        if let Some(tid) = active_live_tab {
            self.emit(HostCommand::RefreshAiPageContext { tab_id: tid });
        }
        let api_key = self.vault.get_ai_key(provider);

        let this = Arc::clone(self);
        tokio::spawn(async move {
            // Give CEF a brief window to deliver fresh DOM text on live tabs or SPAs.
            if let Some(tid) = active_live_tab {
                if page_text.trim().is_empty() {
                    for _ in 0..7 {
                        tokio::time::sleep(std::time::Duration::from_millis(50)).await;
                        if let Some((_, _, fresh)) = this
                            .inner
                            .read()
                            .unwrap()
                            .last_page_snapshots
                            .get(&tid)
                            .cloned()
                        {
                            if !fresh.trim().is_empty() {
                                page_text = fresh;
                                break;
                            }
                        }
                    }
                }
            }

            if !has_custom_model
                && matches!(provider, AiProviderKind::Ollama | AiProviderKind::LmStudio)
            {
                let discovered = this
                    .ai_client
                    .discover_local_models(provider, Some(&local_ep))
                    .await;
                if let Some(first_m) = discovered.first() {
                    model = first_m.clone();
                }
            }

            let (sys_prompt, user_msg) =
                PromptInjectionDetector::build_page_prompts(&page_text, &prompt, summarize);
            if let Some(last) = history.last_mut() {
                last.content = user_msg;
            }

            let res = this
                .ai_client
                .stream_chat(
                    provider,
                    api_key.as_deref(),
                    &model,
                    &sys_prompt,
                    &history,
                    Some(&local_ep),
                    |delta| {
                        this.inner.write().unwrap().ai_stream_buffer.push_str(delta);
                        this.emit(HostCommand::SyncChromeUi);
                    },
                )
                .await;

            let mut g = this.inner.write().unwrap();
            g.ai_streaming = false;
            match res {
                Ok(full) => {
                    let answer = if full.is_empty() {
                        g.ai_stream_buffer.clone()
                    } else {
                        full
                    };
                    if answer.trim().is_empty() {
                        g.ai_messages.push(AiChatMessage {
                            role: "assistant".to_string(),
                            content: format!(
                                "No text was returned by {} ({}). Check your API key, model name, or local server status.",
                                provider.display_name(),
                                model
                            ),
                        });
                    } else {
                        g.ai_messages.push(AiChatMessage {
                            role: "assistant".to_string(),
                            content: answer,
                        });
                    }
                }
                Err(e) => {
                    g.ai_messages.push(AiChatMessage {
                        role: "assistant".to_string(),
                        content: format!("Error: {e}"),
                    });
                }
            }
            g.ai_stream_buffer.clear();
            let sid = g.active_space_id;
            let msgs = g.ai_messages.clone();
            g.space_ai_messages.insert(sid, msgs);
            drop(g);
            this.emit(HostCommand::SyncChromeUi);
        });
    }

    pub fn sync_now(&self) {
        let mut g = self.inner.write().unwrap();
        let Some(ref path_str) = g.settings.folder_sync_path.clone() else {
            return;
        };
        let path = PathBuf::from(path_str);
        let mut svc = self.sync_service.lock().unwrap();
        let mut snap = g.snapshot.clone();
        let mut sets = g.settings.clone();
        if svc.merge_remote_snapshots(&path, &mut snap, &mut sets) {
            g.snapshot = snap;
            g.settings = sets;
        }
        svc.publish_local_snapshot(&path, &g.snapshot, &g.settings);
        g.sync_last_synced = svc.last_synced_utc.map(|d| d.to_rfc3339());
        g.sync_last_error = svc.last_error.clone();
        g.sync_other_devices = svc.other_devices.clone();
        drop(g);
        self.persist_all();
        self.emit(HostCommand::SyncChromeUi);
    }

    pub fn check_updates_async(self: &Arc<Self>) {
        self.check_updates_async_with_feedback(false);
    }

    pub fn check_updates_async_with_feedback(self: &Arc<Self>, manual: bool) {
        {
            let mut g = self.inner.write().unwrap();
            if g.update_status == "checking" || g.update_status == "downloading" {
                return;
            }
            g.update_status = "checking".to_string();
            g.update_error = None;
        }
        self.emit(HostCommand::SyncChromeUi);

        let this = Arc::clone(self);
        tokio::spawn(async move {
            let outcome = this
                .update_checker
                .check_with_outcome(APP_VERSION, None)
                .await;
            let now_label = chrono::Local::now().format("%H:%M").to_string();
            let auto_download_rel: Option<AppReleaseInfo> = {
                let mut g = this.inner.write().unwrap();
                g.update_last_checked = Some(now_label);
                match outcome {
                    UpdateCheckOutcome::UpToDate => {
                        g.latest_release = None;
                        g.update_ready_path = None;
                        g.update_error = None;
                        g.update_status = "up_to_date".to_string();
                        if manual {
                            g.transient_toast =
                                Some(format!("BrexSearch {APP_VERSION} is up to date."));
                        }
                        None
                    }
                    UpdateCheckOutcome::Available(rel) => {
                        let new_ver = rel.version.clone();
                        let same_cached = g
                            .latest_release
                            .as_ref()
                            .map(|prev| prev.version == new_ver)
                            .unwrap_or(false)
                            && g.update_ready_path
                                .as_deref()
                                .map(|p| std::path::Path::new(p).exists())
                                .unwrap_or(false);
                        if !same_cached {
                            g.update_ready_path = None;
                        }
                        if g.settings.update_hidden_build.as_deref() != Some(&new_ver) {
                            g.settings.update_hidden_build = None;
                        }
                        let should_pre_dl = g.settings.updates_auto_install
                            && !same_cached
                            && rel.download_url.is_some()
                            && rel
                                .asset_name
                                .as_deref()
                                .map(|n| n.to_ascii_lowercase().ends_with(".exe"))
                                .unwrap_or(false);
                        g.latest_release = Some(rel.clone());
                        g.update_error = None;
                        if same_cached {
                            g.update_status = "ready".to_string();
                        } else if should_pre_dl {
                            g.update_status = "downloading".to_string();
                        } else {
                            g.update_status = "available".to_string();
                            if manual {
                                g.transient_toast =
                                    Some(format!("Update available: BrexSearch v{new_ver}"));
                            }
                        }
                        if should_pre_dl { Some(rel) } else { None }
                    }
                    UpdateCheckOutcome::Error(err) => {
                        g.update_status = "error".to_string();
                        g.update_error = Some(err);
                        if manual {
                            g.transient_toast =
                                Some("Could not check GitHub Releases right now.".into());
                        }
                        None
                    }
                }
            };
            this.emit(HostCommand::SyncChromeUi);

            if let Some(rel) = auto_download_rel {
                match this.update_checker.download_and_verify(&rel).await {
                    Ok(path) => {
                        let mut g = this.inner.write().unwrap();
                        g.update_ready_path = Some(path.to_string_lossy().into_owned());
                        g.update_status = "ready".to_string();
                        g.update_error = None;
                        g.transient_toast = Some(format!(
                            "BrexSearch v{} downloaded and ready to install.",
                            rel.version
                        ));
                    }
                    Err(e) => {
                        let mut g = this.inner.write().unwrap();
                        g.update_status = "available".to_string();
                        g.update_error = Some(e);
                    }
                }
                this.emit(HostCommand::SyncChromeUi);
            }
        });
    }

    pub fn install_update_async(self: &Arc<Self>) {
        let (rel_opt, ready_opt) = {
            let mut g = self.inner.write().unwrap();
            if g.update_status == "downloading" {
                return;
            }
            let r = g.latest_release.clone();
            let p = g.update_ready_path.clone();
            if r.is_some() && p.as_deref().map(|s| !std::path::Path::new(s).exists()).unwrap_or(true) {
                g.update_status = "downloading".to_string();
                g.update_error = None;
            }
            (r, p)
        };
        let Some(rel) = rel_opt else {
            self.check_updates_async_with_feedback(true);
            return;
        };
        self.emit(HostCommand::SyncChromeUi);

        let this = Arc::clone(self);
        tokio::spawn(async move {
            let pkg_path = if let Some(cached) = ready_opt.filter(|p| std::path::Path::new(p).exists())
            {
                Ok(std::path::PathBuf::from(cached))
            } else if rel.download_url.is_some() {
                this.update_checker.download_and_verify(&rel).await
            } else if let Some(html_url) = rel.html_url.clone() {
                this.open_or_navigate_tab(&html_url, true, false, false, None);
                return;
            } else {
                Err("No installer package available for this release".to_string())
            };

            match pkg_path {
                Ok(path) => {
                    let is_exe = path
                        .extension()
                        .and_then(|e| e.to_str())
                        .map(|e| e.eq_ignore_ascii_case("exe"))
                        .unwrap_or(false);
                    if is_exe {
                        {
                            let mut g = this.inner.write().unwrap();
                            g.update_ready_path = Some(path.to_string_lossy().into_owned());
                            g.update_status = "installing".to_string();
                            g.update_error = None;
                        }
                        this.persist_all();
                        let spawn_res = std::process::Command::new(&path)
                            .args(["/SP-", "/SILENT", "/CLOSEAPPLICATIONS", "/RELAUNCH=1"])
                            .spawn();
                        if let Err(e) = spawn_res {
                            let mut g = this.inner.write().unwrap();
                            g.update_status = "error".to_string();
                            g.update_error = Some(format!("Failed to launch installer: {e}"));
                            g.transient_toast =
                                Some("Failed to launch BrexSearch installer.".into());
                            drop(g);
                            this.emit(HostCommand::SyncChromeUi);
                        } else {
                            this.emit(HostCommand::QuitApplication);
                        }
                    } else {
                        let _ = std::process::Command::new("explorer.exe")
                            .arg(format!("/select,{}", path.display()))
                            .spawn();
                        let mut g = this.inner.write().unwrap();
                        g.update_ready_path = Some(path.to_string_lossy().into_owned());
                        g.update_status = "ready".to_string();
                        g.transient_toast = Some("Downloaded portable update archive.".into());
                        drop(g);
                        this.emit(HostCommand::SyncChromeUi);
                    }
                }
                Err(e) => {
                    let mut g = this.inner.write().unwrap();
                    g.update_status = "error".to_string();
                    g.update_error = Some(e);
                    g.transient_toast = Some("Update download failed.".into());
                    drop(g);
                    this.emit(HostCommand::SyncChromeUi);
                }
            }
        });
    }

    fn remove_bookmark_by_url(node: &mut BookmarkNode, url: &str) -> bool {
        let before = node.children.len();
        node.children
            .retain(|c| !c.url.as_deref().unwrap_or("").eq_ignore_ascii_case(url));
        if node.children.len() < before {
            return true;
        }
        for child in &mut node.children {
            if Self::remove_bookmark_by_url(child, url) {
                return true;
            }
        }
        false
    }

    fn remove_bookmark_by_id(node: &mut BookmarkNode, id: Uuid) -> bool {
        let before = node.children.len();
        node.children.retain(|c| c.id != id);
        if node.children.len() < before {
            return true;
        }
        for child in &mut node.children {
            if Self::remove_bookmark_by_id(child, id) {
                return true;
            }
        }
        false
    }

    pub fn should_block_request(&self, req_url: &str, doc_host: Option<&str>) -> (bool, bool) {
        let g = self.inner.read().unwrap();
        let block = ShieldRuleEngine::should_block_request(
            req_url,
            doc_host,
            g.settings.shield_enabled,
            &g.settings.shield_disabled_hosts,
        );
        (block, g.settings.send_global_privacy_control)
    }

    pub fn record_blocked_request(&self, tab_id: Uuid) {
        let mut g = self.inner.write().unwrap();
        let count = g.tab_blocked_counts.entry(tab_id).or_insert(0);
        *count = count.saturating_add(1);
        let c = *count;
        drop(g);
        if c == 1 || c % 5 == 0 {
            self.emit(HostCommand::SyncChromeUi);
        }
    }

    pub fn reset_blocked_count(&self, tab_id: Uuid) {
        self.inner.write().unwrap().tab_blocked_counts.remove(&tab_id);
    }

    pub fn build_navigation_completed_script(&self, tab_id: Uuid, page_url: &str) -> String {
        let g = self.inner.read().unwrap();
        let host = url::Url::parse(page_url)
            .ok()
            .and_then(|u| u.host_str().map(str::to_string))
            .unwrap_or_default();
        let is_private = g
            .snapshot
            .tabs
            .iter()
            .find(|t| t.id == tab_id)
            .map(|t| t.is_private)
            .unwrap_or(false);

        let mut script = String::new();
        // Shield cosmetic hide (idempotent style element)
        if g.settings.shield_enabled
            && !g
                .settings
                .shield_disabled_hosts
                .iter()
                .any(|h| h.eq_ignore_ascii_case(&host))
        {
            let css = ShieldRuleEngine::build_cosmetic_hide_css(&host);
            script.push_str(&format!(
                "(()=>{{let el=document.getElementById('__search_shield_style')||(()=>{{let s=document.createElement('style');s.id='__search_shield_style';(document.head||document.documentElement).appendChild(s);return s;}})();el.textContent={};}})();\n",
                serde_json::to_string(&css).unwrap_or_default()
            ));
        } else {
            script.push_str("document.getElementById('__search_shield_style')?.remove();\n");
        }

        // Dusk Darkening
        let dusk_on = !g.dusk_paused
            && g.settings.darken_light_pages
            && !g
                .settings
                .dusk_disabled_hosts
                .iter()
                .any(|h| h.eq_ignore_ascii_case(&host));
        script.push_str(&format!(
            "window.__search?.setDusk?.({});\n",
            if dusk_on { "true" } else { "false" }
        ));

        // Link Hover Bubble & Gestures
        script.push_str(&format!(
            "if(window.__searchLinkHover){{window.__searchLinkHover.hoverBubble={};window.__searchLinkHover.backspaceBack={};window.__searchLinkHover.altSplit={};}}\n",
            g.settings.show_hovered_link_bubble,
            g.settings.backspace_goes_back,
            g.settings.alt_click_opens_split
        ));

        // Site Veil Hidden Elements
        let rules: Vec<serde_json::Value> = g
            .snapshot
            .veil_rules
            .iter()
            .filter(|r| r.host.eq_ignore_ascii_case(&host))
            .map(|r| serde_json::json!({ "selector": r.selector, "width": r.width, "height": r.height, "dx": r.dx, "dy": r.dy }))
            .collect();
        if !rules.is_empty() {
            script.push_str(&format!(
                "window.__search?.applyVeilRules?.({});\n",
                serde_json::to_string(&rules).unwrap_or_else(|_| "[]".into())
            ));
        }

        // User Site Styles
        if g.settings.enable_site_styles {
            for st in &g.snapshot.site_styles {
                if st.enabled && st.host.eq_ignore_ascii_case(&host) {
                    script.push_str(&format!(
                        "(()=>{{let el=document.getElementById('__search-user-style')||(()=>{{let s=document.createElement('style');s.id='__search-user-style';(document.head||document.documentElement).appendChild(s);return s;}})();el.textContent={};}})();\n",
                        serde_json::to_string(&st.css).unwrap_or_default()
                    ));
                }
            }
        }

        // Video Keys & AutoScroll & YouTube Ads
        script.push_str(&format!(
            "if(window.__searchVideoKeys){{window.__searchVideoKeys.enabled={};window.__searchVideoKeys.waitForClick={};window.__searchVideoKeys.doubleEsc={};}}\nif(window.__searchAutoScroll){{window.__searchAutoScroll.middleClickEnabled={};window.__searchAutoScroll.smoothWheel={};}}\nif(window.__searchYoutubeAds){{window.__searchYoutubeAds.enabled={};}}\n",
            g.settings.space_and_arrows_control_videos,
            g.settings.videos_wait_for_click,
            g.settings.press_esc_twice_for_full_screen,
            g.settings.middle_click_auto_scroll,
            g.settings.smooth_mouse_wheel,
            g.settings.shield_enabled
        ));

        // Extensions content scripts
        for (ext_css, ext_js) in
            self.extensions_svc
                .collect_matching_injections(&g.extensions, page_url, is_private)
        {
            if !ext_css.is_empty() {
                script.push_str(&format!(
                    "(()=>{{let s=document.createElement('style');s.textContent={};(document.head||document.documentElement).appendChild(s);}})();\n",
                    serde_json::to_string(&ext_css).unwrap_or_default()
                ));
            }
            if !ext_js.is_empty() {
                script.push_str(&ext_js);
                script.push('\n');
            }
        }

        // Form autofill suggestion payload if fill_sign_ins enabled
        if g.settings.fill_sign_ins {
            let creds = self.vault.get_credentials_for_host(&host);
            if let Some(first) = creds.first() {
                script.push_str(&format!(
                    "window.__search?.fillLogin?.({},{});\n",
                    serde_json::to_string(&first.username).unwrap_or_default(),
                    serde_json::to_string(&first.password).unwrap_or_default(),
                ));
            }
        }

        script
    }
}

impl AgentBrowserBridge for AppState {
    fn is_coding_agents_enabled(&self) -> bool {
        self.inner.read().unwrap().settings.coding_agents_enabled
    }

    fn list_non_private_tabs(&self, include_user_tabs: bool) -> Vec<AgentTabSummary> {
        let g = self.inner.read().unwrap();
        g.snapshot
            .tabs
            .iter()
            .filter(|t| !t.is_private && (include_user_tabs || t.is_agent_owned))
            .map(|t| AgentTabSummary {
                id: t.id,
                space_id: t.space_id,
                url: t.url.clone(),
                title: t.display_title().to_string(),
                is_agent_owned: t.is_agent_owned,
            })
            .collect()
    }

    async fn open_agent_tab(&self, url: &str, space_id: Option<Uuid>) -> anyhow::Result<AgentTabSummary> {
        let normalized = UrlClassifier::try_normalize_navigable_url(url, true)
            .unwrap_or_else(|| url.to_string());
        let tid = {
            let mut g = self.inner.write().unwrap();
            let sid = space_id.unwrap_or(g.active_space_id);
            let mut tab = TabItem::new(sid, &normalized);
            tab.is_agent_owned = true;
            let id = tab.id;
            g.snapshot.tabs.push(tab);
            id
        };
        let (sid, pid) = {
            let g = self.inner.read().unwrap();
            (
                g.snapshot.tabs.iter().find(|t| t.id == tid).map(|t| t.space_id).unwrap_or(g.active_space_id),
                g.active_profile_id,
            )
        };
        if Self::is_live_web_url(&normalized) {
            self.emit(HostCommand::EnsureTabLoaded {
                tab_id: tid,
                space_id: sid,
                profile_id: pid,
                url: normalized.clone(),
                is_private: false,
                reload_from_origin: false,
            });
        }
        self.emit(HostCommand::SyncChromeUi);
        Ok(AgentTabSummary {
            id: tid,
            space_id: sid,
            url: normalized,
            title: "Agent Tab".to_string(),
            is_agent_owned: true,
        })
    }

    async fn read_page(&self, tab_id: Uuid) -> Option<AgentPageSnapshot> {
        let (tx, rx) = oneshot::channel();
        self.emit(HostCommand::AgentReadPage { tab_id, reply: tx });
        rx.await.ok().flatten()
    }

    async fn wait_for(
        &self,
        tab_id: Uuid,
        selector: Option<&str>,
        text: Option<&str>,
        timeout_ms: u32,
    ) -> bool {
        let (tx, rx) = oneshot::channel();
        self.emit(HostCommand::AgentWaitFor {
            tab_id,
            selector: selector.map(str::to_string),
            text: text.map(str::to_string),
            timeout_ms,
            reply: tx,
        });
        rx.await.unwrap_or(false)
    }

    async fn act(
        &self,
        tab_id: Uuid,
        action: &str,
        selector: &str,
        value: Option<&str>,
    ) -> (bool, String) {
        let (tx, rx) = oneshot::channel();
        self.emit(HostCommand::AgentAct {
            tab_id,
            action: action.to_string(),
            selector: selector.to_string(),
            value: value.map(str::to_string),
            reply: tx,
        });
        rx.await.unwrap_or((false, "Browser window unavailable".to_string()))
    }

    async fn close_agent_tab(&self, tab_id: Uuid) -> bool {
        let is_agent = self
            .inner
            .read()
            .unwrap()
            .snapshot
            .tabs
            .iter()
            .find(|t| t.id == tab_id)
            .map(|t| t.is_agent_owned)
            .unwrap_or(false);
        if is_agent {
            self.close_tab(tab_id);
        }
        is_agent
    }

    async fn request_user_consent(&self, identity: AgentClientIdentity) -> AgentConsentPromptResult {
        let req_id = Uuid::new_v4();
        let (tx, rx) = oneshot::channel();
        self.consent_waiters.lock().unwrap().insert(req_id, tx);
        {
            let mut g = self.inner.write().unwrap();
            g.consent_queue.push(PendingConsentModal {
                request_id: req_id,
                client_name: identity.client_name,
                executable_path: identity.executable_path,
                is_signed: identity.is_signed,
                signer_name: identity.signer_name,
                verification_status: identity.verification_status,
            });
            g.modal_open = Some("consent".to_string());
        }
        self.emit_layout_sync();
        self.emit(HostCommand::SyncChromeUi);
        rx.await.unwrap_or(AgentConsentPromptResult {
            decision: AgentConsentDecision::Deny,
            can_see_open_tabs: false,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_app() -> (Arc<AppState>, PathBuf) {
        let dir = std::env::temp_dir().join(format!("brex_app_test_{}", Uuid::new_v4().simple()));
        let app = AppState::initialize(Some(dir.clone()));
        (app, dir)
    }

    #[test]
    fn test_navigation_split_pin_and_archive() {
        let (app, dir) = temp_app();
        let t1 = app.open_or_navigate_tab("example.com", false, false, false, None);
        {
            let g = app.inner.read().unwrap();
            let tab = g.snapshot.tabs.iter().find(|t| t.id == t1).unwrap();
            assert_eq!(tab.url, "https://example.com/");
        }

        // Split current tab
        app.create_split_for_current(Some("https://rust-lang.org"));
        {
            let g = app.inner.read().unwrap();
            assert_eq!(g.snapshot.splits.len(), 1);
            assert_eq!(g.snapshot.splits[0].tab_ids.len(), 2);
            assert_eq!(g.snapshot.splits[0].sizes, vec![0.5, 0.5]);
        }

        // Close second split pane dissolves the 1-pane split & archives tab
        let second_id = app.inner.read().unwrap().snapshot.splits[0].tab_ids[1];
        app.close_tab(second_id);
        {
            let g = app.inner.read().unwrap();
            assert!(g.snapshot.splits.is_empty());
            assert_eq!(g.snapshot.archive.len(), 1);
            assert_eq!(g.snapshot.archive[0].url, "https://rust-lang.org/");
        }

        // Reopen closed tab
        app.reopen_closed_tab();
        {
            let g = app.inner.read().unwrap();
            let aid = g.active_tab_id.unwrap();
            assert_eq!(
                g.snapshot.tabs.iter().find(|t| t.id == aid).unwrap().url,
                "https://rust-lang.org/"
            );
        }

        // Omnibox prefix shortcut `gh tokio`
        let tid = app.open_or_navigate_tab("gh tokio", true, false, false, None);
        {
            let g = app.inner.read().unwrap();
            assert_eq!(
                g.snapshot.tabs.iter().find(|t| t.id == tid).unwrap().url,
                "https://github.com/search?q=tokio"
            );
        }

        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn test_space_and_arc_preset_roundtrip() {
        let (app, dir) = temp_app();
        app.handle_webview_message(
            &json!({ "type": "apply_arc_preset" }).to_string(),
            None,
        );
        assert!(app.inner.read().unwrap().settings.pins_as_rows);
        assert!(app.inner.read().unwrap().arc_setup_snapshot.is_some());

        app.handle_webview_message(
            &json!({ "type": "undo_arc_preset" }).to_string(),
            None,
        );
        assert!(!app.inner.read().unwrap().settings.pins_as_rows);
        assert!(app.inner.read().unwrap().arc_setup_snapshot.is_none());

        app.handle_webview_message(
            &json!({ "type": "create_space", "name": "Work", "colourHex": "#CFE8D4", "sharesSignIns": false }).to_string(),
            None,
        );
        {
            let g = app.inner.read().unwrap();
            assert_eq!(g.snapshot.spaces.len(), 2);
            assert_eq!(g.snapshot.spaces[1].name, "Work");
            assert!(!g.snapshot.spaces[1].shares_sign_ins);
        }

        // Update contrast dial level & route github.com -> Work via Link Rules
        let (personal_id, work_id) = {
            let g = app.inner.read().unwrap();
            (g.snapshot.spaces[0].id, g.snapshot.spaces[1].id)
        };
        app.handle_webview_message(
            &json!({ "type": "update_space", "spaceId": work_id.to_string(), "contrastLevel": 8 }).to_string(),
            None,
        );
        app.handle_webview_message(
            &json!({
                "type": "save_link_rules",
                "rules": [{ "site": "github", "matchMode": "contains", "spaceId": work_id.to_string() }]
            }).to_string(),
            None,
        );
        app.handle_webview_message(
            &json!({ "type": "switch_space", "spaceId": personal_id.to_string() }).to_string(),
            None,
        );
        let routed_tab = app.open_or_navigate_tab("https://github.com/driceroland/Search", true, false, false, None);
        {
            let g = app.inner.read().unwrap();
            assert_eq!(g.snapshot.spaces[1].contrast_level, 8);
            assert_eq!(g.snapshot.tabs.iter().find(|t| t.id == routed_tab).unwrap().space_id, work_id);
        }

        // Create color-tinted Tab Group
        app.handle_webview_message(
            &json!({ "type": "create_group", "name": "Road Trip", "colourHex": "#6366F1", "tabIds": [routed_tab.to_string()] }).to_string(),
            None,
        );
        {
            let g = app.inner.read().unwrap();
            assert_eq!(g.snapshot.tab_groups.len(), 1);
            assert_eq!(g.snapshot.tab_groups[0].name, "Road Trip");
            assert_eq!(g.snapshot.tab_groups[0].colour_hex, "#6366F1");
        }
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn test_dia_workspace_nesting_meetings_splits_and_decks() {
        let (app, dir) = temp_app();
        app.handle_webview_message(
            &json!({ "type": "create_space", "name": "Work", "colourHex": "#CFE8D4", "sharesSignIns": false }).to_string(),
            None,
        );
        let work_space_id = app
            .inner
            .read()
            .unwrap()
            .snapshot
            .spaces
            .iter()
            .find(|s| s.name == "Work")
            .expect("Work space")
            .id;

        // 1. Update Work space contrast all the way to 11 + custom per-Profile home theme
        app.handle_webview_message(
            &json!({
                "type": "update_space",
                "spaceId": work_space_id.to_string(),
                "contrastLevel": 15, // clamped to 11
                "homeTheme": "northernLights"
            })
            .to_string(),
            None,
        );
        {
            let g = app.inner.read().unwrap();
            let ws = g.snapshot.spaces.iter().find(|s| s.id == work_space_id).unwrap();
            assert_eq!(ws.contrast_level, 11);
            assert_eq!(ws.home_theme, Some(HomeThemeKind::NorthernLights));
        }

        // 2. Nestable Tab Groups + cycle protection
        app.handle_webview_message(
            &json!({ "type": "create_group", "name": "Q2 Planning", "colourHex": "#6366F1" }).to_string(),
            None,
        );
        app.handle_webview_message(
            &json!({ "type": "create_group", "name": "Design Review", "colourHex": "#EC4899" }).to_string(),
            None,
        );
        let (parent_gid, child_gid) = {
            let g = app.inner.read().unwrap();
            (g.snapshot.tab_groups[0].id, g.snapshot.tab_groups[1].id)
        };
        app.handle_webview_message(
            &json!({ "type": "nest_group", "groupId": child_gid.to_string(), "parentId": parent_gid.to_string() }).to_string(),
            None,
        );
        // Attempt cycle (parent into child) -> ignored
        app.handle_webview_message(
            &json!({ "type": "nest_group", "groupId": parent_gid.to_string(), "parentId": child_gid.to_string() }).to_string(),
            None,
        );
        {
            let g = app.inner.read().unwrap();
            assert_eq!(g.snapshot.tab_groups[1].parent_id, Some(parent_gid));
            assert_eq!(g.snapshot.tab_groups[0].parent_id, None);
        }

        // 3. Move tab between Spaces -> smart link rule suggestion -> accept rule
        let tab_id = app.open_or_navigate_tab("https://linear.app/issue/BRX-42", true, false, false, None);
        app.handle_webview_message(
            &json!({ "type": "move_tab_to_space", "tabId": tab_id.to_string(), "spaceId": work_space_id.to_string() }).to_string(),
            None,
        );
        {
            let g = app.inner.read().unwrap();
            let sug = g.suggested_link_rule.as_ref().expect("suggested link rule");
            assert_eq!(sug["site"], "linear.app");
            assert_eq!(sug["spaceId"], work_space_id.to_string());
        }
        app.handle_webview_message(&json!({ "type": "accept_rule_suggestion" }).to_string(), None);
        {
            let g = app.inner.read().unwrap();
            assert!(g.suggested_link_rule.is_none());
            assert!(g.settings.space_link_routes.iter().any(|r| r.site == "linear.app" && r.space_id == work_space_id));
        }

        // 4. Organize Tabs auto-grouping
        app.open_or_navigate_tab("https://github.com/driceroland/Search/pull/10", true, false, false, None);
        app.open_or_navigate_tab("https://github.com/driceroland/Search/issues/12", true, false, false, None);
        app.handle_webview_message(&json!({ "type": "auto_organize_tabs" }).to_string(), None);
        {
            let g = app.inner.read().unwrap();
            assert!(g.snapshot.tab_groups.iter().any(|grp| grp.name.to_lowercase().contains("github") || grp.name.contains("Engineering")));
        }

        // 5. Better Meetings + Split Presets + Decks
        app.handle_webview_message(
            &json!({
                "type": "add_meeting",
                "title": "Design Critique",
                "callUrl": "https://meet.google.com/abc-defg-hij",
                "notesUrl": "https://notion.so/design-notes",
                "minutesFromNow": 8
            })
            .to_string(),
            None,
        );
        let meeting_id = app.inner.read().unwrap().snapshot.meetings[0].id;
        app.handle_webview_message(
            &json!({ "type": "open_meeting_split", "meetingId": meeting_id.to_string() }).to_string(),
            None,
        );
        {
            let g = app.inner.read().unwrap();
            assert!(g.snapshot.splits.len() >= 1);
        }

        app.handle_webview_message(
            &json!({ "type": "save_split_preset", "name": "Weekly 1:1" }).to_string(),
            None,
        );
        app.handle_webview_message(
            &json!({ "type": "generate_deck", "topic": "Q2 Browser Roadmap" }).to_string(),
            None,
        );
        {
            let g = app.inner.read().unwrap();
            assert_eq!(g.snapshot.split_presets.len(), 1);
            assert_eq!(g.snapshot.split_presets[0].name, "Weekly 1:1");
            assert_eq!(g.snapshot.decks.len(), 1);
            assert!(g.snapshot.decks[0].slides.len() >= 3);
        }

        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn test_ai_key_camel_config_and_demo_sidebar_workspace() {
        let (app, dir) = temp_app();

        // 1. Verify API key saving & camelCase aiKeysConfigured sync matching settings.aiProvider
        app.handle_webview_message(
            &json!({ "type": "update_settings", "patch": { "aiProvider": "gemini" } }).to_string(),
            None,
        );
        app.handle_webview_message(
            &json!({ "type": "save_ai_key", "provider": "gemini", "apiKey": "  AIzaTestKey123  " }).to_string(),
            None,
        );
        let state_json = app.compute_state_json();
        assert_eq!(state_json["settings"]["aiProvider"], "gemini");
        assert_eq!(state_json["aiKeysConfigured"]["gemini"], true);
        assert_eq!(app.vault.get_ai_key(AiProviderKind::Gemini).as_deref(), Some("AIzaTestKey123"));

        app.handle_webview_message(
            &json!({ "type": "remove_ai_key", "provider": "gemini" }).to_string(),
            None,
        );
        let state_after = app.compute_state_json();
        assert_eq!(state_after["aiKeysConfigured"]["gemini"], false);

        // 2. Verify Built-in Local AI analyzer synthesizes page content cleanly offline
        let local_reply = AiClient::local_offline_reply(&[brex_services::ai::AiChatMessage {
            role: "user".into(),
            content: "<PAGE_CONTENT>\nBrexSearch Native Windows Browser\nSupports OKLab contrast dials, nestable Tab Groups, and encrypted DPAPI AI keys.\n</PAGE_CONTENT>\nQuestion: What contrast dials does it support?".into(),
        }]);
        assert!(local_reply.contains("OKLab contrast dials"));

        // 3. Verify Demo Sidebar Workspace populates Favorite tiles, Wide Pin row, Pin Folder, and Tab Group
        app.handle_webview_message(&json!({ "type": "load_demo_workspace" }).to_string(), None);
        {
            let g = app.inner.read().unwrap();
            let square_pins = g.snapshot.tabs.iter().filter(|t| t.is_pinned && !t.is_pin_row && t.pin_folder_id.is_none()).count();
            let row_pins = g.snapshot.tabs.iter().filter(|t| t.is_pinned && t.is_pin_row).count();
            assert_eq!(square_pins, 6);
            assert_eq!(row_pins, 1);
            assert_eq!(g.snapshot.pin_folders.len(), 1);
            assert_eq!(g.snapshot.tab_groups.len(), 1);
            assert_eq!(g.snapshot.tab_groups[0].name, "Road Trip");
        }

        // 4. Verify save_to_read_later & set_ai_model & quote-trimmed save_ai_key
        app.handle_webview_message(
            &json!({ "type": "save_ai_key", "provider": "openai", "apiKey": "  \"sk-test-quoted\"  " }).to_string(),
            None,
        );
        assert_eq!(app.vault.get_ai_key(AiProviderKind::OpenAi).as_deref(), Some("sk-test-quoted"));
        app.handle_webview_message(
            &json!({ "type": "set_ai_model", "provider": "openAi", "model": "gpt-4.1-mini" }).to_string(),
            None,
        );
        assert_eq!(
            app.inner.read().unwrap().settings.ai_selected_models.get("openAi").map(String::as_str),
            Some("gpt-4.1-mini")
        );
        app.handle_webview_message(
            &json!({ "type": "save_to_read_later", "url": "https://docs.rs", "title": "Docs.rs" }).to_string(),
            None,
        );
        {
            let g = app.inner.read().unwrap();
            let rl = g.snapshot.pin_folders.iter().find(|f| f.name == "Read Later").unwrap();
            assert!(g.snapshot.tabs.iter().any(|t| t.pin_folder_id == Some(rl.id) && t.url == "https://docs.rs"));
        }

        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn test_page_message_sandbox_blocks_privileged_actions_and_validates_urls() {
        let (app, dir) = temp_app();
        let tab_id = app.open_or_navigate_tab("https://evil.com/article", true, false, false, None);

        // Privileged chrome messages must be ignored when originating from a webpage
        app.handle_page_webview_message(
            &json!({ "type": "save_ai_key", "provider": "openAi", "apiKey": "sk-spoof" }).to_string(),
            tab_id,
        );
        assert!(app.vault.get_ai_key(AiProviderKind::OpenAi).is_none());

        app.handle_page_webview_message(
            &json!({ "type": "update_settings", "patch": { "shieldEnabled": false } }).to_string(),
            tab_id,
        );
        assert!(app.inner.read().unwrap().settings.shield_enabled);

        // Dangerous URI schemes must be rejected for peek_link & split_link
        app.handle_page_webview_message(
            &json!({ "type": "peek_link", "href": "javascript:alert(1)" }).to_string(),
            tab_id,
        );
        app.handle_page_webview_message(
            &json!({ "type": "peek_link", "href": "file:///C:/Windows/win.ini" }).to_string(),
            tab_id,
        );
        assert!(app.inner.read().unwrap().peek_url.is_none());

        // Cross-origin credential poisoning from a webpage must be rejected
        app.handle_page_webview_message(
            &json!({ "type": "credentials_submit", "host": "bank.com", "username": "alice", "password": "secret" }).to_string(),
            tab_id,
        );
        assert!(app.vault.get_all_credentials().into_iter().all(|c| !c.host.eq_ignore_ascii_case("bank.com")));

        // Safe HTTPS peek_link (with link_hover.js `href` field) works cleanly
        app.handle_page_webview_message(
            &json!({ "type": "peek_link", "href": "https://example.com/docs", "title": "Docs" }).to_string(),
            tab_id,
        );
        assert_eq!(
            app.inner.read().unwrap().peek_url.as_deref(),
            Some("https://example.com/docs")
        );

        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn test_split_opens_search_new_tab_omnibox_and_horizon_settings() {
        let (app, dir) = temp_app();
        {
            let g = app.inner.read().unwrap();
            assert!(g.settings.split_opens_search);
            assert!(!g.settings.new_tab_opens_omnibox);
            assert!(!g.settings.sidebar_footer_home_bookmarks);
        }

        app.handle_webview_message(
            &json!({
                "type": "update_settings",
                "patch": {
                    "homeTheme": "horizonBlue",
                    "newTabOpensOmnibox": true,
                    "sidebarFooterHomeBookmarks": true
                }
            })
            .to_string(),
            None,
        );
        {
            let g = app.inner.read().unwrap();
            assert_eq!(g.settings.home_theme, HomeThemeKind::HorizonBlue);
            assert!(g.settings.new_tab_opens_omnibox);
            assert!(g.settings.sidebar_footer_home_bookmarks);
        }

        // Opening split creates a blank search pane ready for input, and targetTabId navigates in-place
        let t1 = app.open_or_navigate_tab("https://example.com", true, false, false, None);
        app.create_split_for_current(None);
        let split_pane_id = {
            let g = app.inner.read().unwrap();
            let sp = g.snapshot.splits.last().expect("split created");
            assert_eq!(sp.tab_ids[0], t1);
            let t2_id = sp.tab_ids[1];
            let t2 = g.snapshot.tabs.iter().find(|t| t.id == t2_id).unwrap();
            assert!(t2.url.is_empty());
            t2_id
        };

        app.handle_webview_message(
            &json!({
                "type": "navigate",
                "input": "https://rust-lang.org",
                "targetTabId": split_pane_id
            })
            .to_string(),
            None,
        );
        {
            let g = app.inner.read().unwrap();
            let t2 = g.snapshot.tabs.iter().find(|t| t.id == split_pane_id).unwrap();
            assert_eq!(t2.url, "https://rust-lang.org/");
            assert!(t2.split_id.is_some());
        }

        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn test_sidebar_media_player_pill_state_and_controls() {
        let (app, dir) = temp_app();
        let tid = app.open_or_navigate_tab("https://www.youtube.com/watch?v=demo", true, false, false, None);
        {
            let mut g = app.inner.write().unwrap();
            if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == tid) {
                t.is_playing_audio = true;
            }
            g.media_tab_id = Some(tid);
        }

        let state_on = app.compute_state_json();
        assert_eq!(state_on["mediaPlayer"]["tabId"], tid.to_string());
        assert_eq!(state_on["mediaPlayer"]["isPlaying"], true);
        assert_eq!(state_on["mediaPlayer"]["isMuted"], false);

        app.handle_webview_message(&json!({ "type": "media_control", "tabId": tid, "action": "mute" }).to_string(), None);
        app.handle_webview_message(&json!({ "type": "media_control", "tabId": tid, "action": "toggle" }).to_string(), None);
        let state_paused = app.compute_state_json();
        assert_eq!(state_paused["mediaPlayer"]["isMuted"], true);
        assert_eq!(state_paused["mediaPlayer"]["isPlaying"], false);

        app.handle_webview_message(&json!({ "type": "media_control", "tabId": tid, "action": "dismiss" }).to_string(), None);
        let state_cleared = app.compute_state_json();
        assert!(state_cleared["mediaPlayer"].is_null());

        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn test_profile_create_switch_and_delete() {
        let (app, dir) = temp_app();
        let p1 = app.inner.read().unwrap().active_profile_id;

        app.handle_webview_message(&json!({ "type": "create_profile", "name": "Studio" }).to_string(), None);
        let p2 = app.inner.read().unwrap().active_profile_id;
        assert_ne!(p1, p2);
        assert_eq!(app.inner.read().unwrap().profiles.len(), 2);

        app.handle_webview_message(&json!({ "type": "switch_profile", "profileId": p1.to_string() }).to_string(), None);
        assert_eq!(app.inner.read().unwrap().active_profile_id, p1);

        app.handle_webview_message(&json!({ "type": "delete_profile", "profileId": p2.to_string() }).to_string(), None);
        assert_eq!(app.inner.read().unwrap().profiles.len(), 1);
        assert_eq!(app.inner.read().unwrap().active_profile_id, p1);

        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn test_member_id_identity_settings_persist() {
        let (app, dir) = temp_app();
        app.handle_webview_message(
            &json!({
                "type": "update_settings",
                "patch": {
                    "welcomed": true,
                    "memberFirstName": "Kai",
                    "memberAge": "22",
                    "memberRole": "Developer",
                    "memberIdNumber": "020801"
                }
            })
            .to_string(),
            None,
        );
        let state = app.compute_state_json();
        assert_eq!(state["settings"]["welcomed"], true);
        assert_eq!(state["settings"]["memberFirstName"], "Kai");
        assert_eq!(state["settings"]["memberAge"], "22");
        assert_eq!(state["settings"]["memberRole"], "Developer");
        assert_eq!(state["settings"]["memberIdNumber"], "020801");
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn test_split_resize_and_close_pane_dissolves_and_focuses_sibling() {
        let (app, dir) = temp_app();
        let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel();
        app.attach_host(tx, Arc::new(|| {}));

        let left_id = app.open_or_navigate_tab("https://example.com", true, false, false, None);
        app.create_split_for_current(Some("https://www.iana.org/domains/reserved"));
        let (split_id, right_id) = {
            let g = app.inner.read().unwrap();
            let sp = g.snapshot.splits.first().expect("split created");
            assert_eq!(sp.tab_ids.len(), 2);
            (sp.id, sp.tab_ids[1])
        };

        let stage = RectSpec {
            x: 240,
            y: 44,
            width: 1200,
            height: 800,
        };
        {
            let mut g = app.inner.write().unwrap();
            g.stage_rect = stage;
            g.pane_rects.insert(
                left_id,
                RectSpec {
                    x: 240,
                    y: 80,
                    width: 595,
                    height: 760,
                },
            );
            g.pane_rects.insert(
                right_id,
                RectSpec {
                    x: 845,
                    y: 80,
                    width: 595,
                    height: 760,
                },
            );
        }
        while rx.try_recv().is_ok() {}

        app.handle_webview_message(
            &json!({
                "type": "resize_split",
                "splitId": split_id.to_string(),
                "sizes": [64.0, 36.0]
            })
            .to_string(),
            None,
        );

        let mut saw_sync = false;
        while let Ok(cmd) = rx.try_recv() {
            if matches!(cmd, HostCommand::SyncChromeUi) {
                saw_sync = true;
            }
        }
        assert!(saw_sync, "resize_split should emit SyncChromeUi");
        {
            let g = app.inner.read().unwrap();
            let sp = g.snapshot.splits.first().unwrap();
            assert!((sp.sizes[0] - 0.64).abs() < 1e-4);
            assert!((sp.sizes[1] - 0.36).abs() < 1e-4);
        }

        app.handle_webview_message(
            &json!({
                "type": "close_split_pane",
                "tabId": right_id.to_string()
            })
            .to_string(),
            None,
        );

        {
            let g = app.inner.read().unwrap();
            assert!(g.snapshot.splits.is_empty(), "2-pane split should dissolve");
            assert_eq!(g.active_tab_id, Some(left_id), "surviving split sibling must become active");
            let left_tab = g.snapshot.tabs.iter().find(|t| t.id == left_id).unwrap();
            assert!(left_tab.split_id.is_none());
            assert!(
                !g.pane_rects.contains_key(&left_id),
                "stale half-width pane rect must be cleared on dissolve"
            );
        }

        let mut last_panes = None;
        while let Ok(cmd) = rx.try_recv() {
            if let HostCommand::UpdateLayout { panes, .. } = cmd {
                last_panes = Some(panes);
            }
        }
        let panes = last_panes.expect("close_split_pane emits UpdateLayout");
        assert_eq!(panes.len(), 1);
        assert_eq!(panes[0].tab_id, left_id);
        assert_eq!(panes[0].rect.width, stage.width);

        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn test_three_pane_split_close_rebalances_sizes() {
        let (app, dir) = temp_app();
        app.open_or_navigate_tab("https://example.com", true, false, false, None);
        app.create_split_for_current(Some("https://rust-lang.org"));
        app.create_split_for_current(Some("https://www.wikipedia.org"));

        let (split_id, mid_id) = {
            let g = app.inner.read().unwrap();
            let sp = g.snapshot.splits.first().unwrap();
            assert_eq!(sp.tab_ids.len(), 3);
            (sp.id, sp.tab_ids[1])
        };

        app.handle_webview_message(
            &json!({
                "type": "resize_split",
                "splitId": split_id.to_string(),
                "sizes": [0.5, 0.25, 0.25]
            })
            .to_string(),
            None,
        );

        app.handle_webview_message(
            &json!({
                "type": "close_split_pane",
                "tabId": mid_id.to_string()
            })
            .to_string(),
            None,
        );

        let g = app.inner.read().unwrap();
        let sp = g.snapshot.splits.first().expect("2 panes remain in split");
        assert_eq!(sp.tab_ids.len(), 2);
        assert_eq!(sp.sizes.len(), 2);
        let sum: f64 = sp.sizes.iter().sum();
        assert!((sum - 1.0).abs() < 1e-6);
        assert!((sp.sizes[0] - (0.5 / 0.75)).abs() < 1e-4);
        assert!((sp.sizes[1] - (0.25 / 0.75)).abs() < 1e-4);

        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn favorite_tile_add_unload_and_remove() {
        let (app, dir) = temp_app();
        let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel();
        app.attach_host(tx, Arc::new(|| {}));

        app.handle_webview_message(
            &json!({
                "type": "add_favorite_tile",
                "url": "https://github.com",
                "title": "GitHub"
            })
            .to_string(),
            None,
        );

        let fav_id = {
            let g = app.inner.read().unwrap();
            let fav = g
                .snapshot
                .tabs
                .iter()
                .find(|t| t.is_pinned && !t.is_pin_row && t.url.starts_with("https://github.com"))
                .expect("favorite tile created");
            assert!(fav.is_sleeping, "newly added favorite starts unloaded");
            assert!(
                fav.pin_home_url.as_deref().unwrap_or("").starts_with("https://github.com"),
                "pin_home_url recorded"
            );
            fav.id
        };

        // Activate favorite and navigate deeper
        app.select_tab(fav_id);
        {
            let mut g = app.inner.write().unwrap();
            if let Some(t) = g.snapshot.tabs.iter_mut().find(|t| t.id == fav_id) {
                t.url = "https://github.com/BrextherFx/brexsearch".to_string();
            }
        }
        while rx.try_recv().is_ok() {}

        // Trigger file.closeTab (Ctrl+W) while browsing the active Favorite tab
        app.handle_webview_message(
            &json!({
                "type": "trigger_command",
                "commandId": "file.closeTab"
            })
            .to_string(),
            None,
        );

        let mut saw_close_webview = false;
        while let Ok(cmd) = rx.try_recv() {
            if matches!(cmd, HostCommand::CloseTabWebView { tab_id } if tab_id == fav_id) {
                saw_close_webview = true;
            }
        }
        assert!(saw_close_webview, "unloading favorite must close its webview");

        {
            let g = app.inner.read().unwrap();
            let fav = g
                .snapshot
                .tabs
                .iter()
                .find(|t| t.id == fav_id)
                .expect("favorite must remain pinned after closing active tab");
            assert!(fav.is_sleeping, "favorite should sleep when unloaded");
            assert!(
                fav.url.starts_with("https://github.com") && !fav.url.contains("BrextherFx"),
                "favorite URL should reset to pin_home_url, got {}",
                fav.url
            );
            assert_ne!(g.active_tab_id, Some(fav_id), "focus should switch off unloaded favorite");
        }

        // Explicitly removing favorite deletes it permanently
        app.handle_webview_message(
            &json!({
                "type": "close_tab",
                "tabId": fav_id.to_string()
            })
            .to_string(),
            None,
        );

        {
            let g = app.inner.read().unwrap();
            assert!(
                !g.snapshot.tabs.iter().any(|t| t.id == fav_id),
                "close_tab must permanently remove favorite tile"
            );
        }

        let _ = std::fs::remove_dir_all(dir);
    }
}
