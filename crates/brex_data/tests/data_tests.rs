use std::sync::Arc;
use brex_core::models::{AiProviderKind, AppSettings, BookmarkNode, Profile, RememberedAgent, TabItem};
use brex_core::security::SecretProtector;
use brex_data::importers::BrowserImportService;
use brex_data::sqlite::FaviconDbStore;
use brex_data::stores::{ProfileDataManager, VaultStore};
use chrono::{Duration, Utc};
use uuid::Uuid;

struct MockXorProtector;

impl SecretProtector for MockXorProtector {
    fn protect(&self, plain: &[u8]) -> anyhow::Result<Vec<u8>> {
        Ok(plain.iter().map(|b| b ^ 0x5A).collect())
    }
    fn unprotect(&self, cipher: &[u8]) -> anyhow::Result<Vec<u8>> {
        Ok(cipher.iter().map(|b| b ^ 0x5A).collect())
    }
}

fn temp_test_dir(name: &str) -> std::path::PathBuf {
    let dir = std::env::temp_dir().join(format!("brex_data_test_{name}_{}", Uuid::new_v4().simple()));
    std::fs::create_dir_all(&dir).unwrap();
    dir
}

#[test]
fn profile_data_manager_and_vault_roundtrip() {
    let root = temp_test_dir("vault");
    let mgr = ProfileDataManager::new(Some(root.clone()));

    let mut settings = AppSettings::default();
    let snap_arc = settings.apply_arc_setup_preset();
    assert!(settings.spaces_enabled);
    mgr.save_settings(&settings);
    let reloaded = mgr.load_settings();
    assert!(reloaded.spaces_enabled);
    settings.restore_arc_setup_snapshot(&snap_arc);

    let prof = Profile::default();
    mgr.save_profiles(&[prof.clone()]);
    let loaded_profiles = mgr.load_profiles();
    assert_eq!(loaded_profiles[0].id, prof.id);

    let protector = Arc::new(MockXorProtector);
    let vault = VaultStore::new(mgr.vault_path(), protector.clone());
    vault.save_or_update_credential("github.com", "alice", "s3cr3t");
    vault.set_ai_key(AiProviderKind::OpenAi, Some("sk-test-123")).unwrap();
    vault.trust_agent(RememberedAgent {
        client_name: "ClaudeCode".into(),
        executable_path: r"C:\Tools\claude.exe".into(),
        signer_name: Some("Anthropic".into()),
        thumbprint: Some("ABC123".into()),
        added_utc: Utc::now(),
        last_used_utc: Utc::now(),
        can_see_open_tabs: true,
        suspended: false,
    });

    // Stale agent > 30 days should prune cleanly
    vault.trust_agent(RememberedAgent {
        client_name: "OldAgent".into(),
        executable_path: r"C:\Tools\old.exe".into(),
        signer_name: None,
        thumbprint: None,
        added_utc: Utc::now() - Duration::days(35),
        last_used_utc: Utc::now() - Duration::days(1),
        can_see_open_tabs: false,
        suspended: false,
    });

    let vault2 = VaultStore::new(mgr.vault_path(), protector);
    let creds = vault2.get_credentials_for_host("gist.github.com");
    assert_eq!(creds.len(), 1);
    assert_eq!(creds[0].password, "s3cr3t");
    assert_eq!(vault2.get_ai_key(AiProviderKind::OpenAi).as_deref(), Some("sk-test-123"));
    let agents = vault2.get_trusted_agents();
    assert_eq!(agents.len(), 1);
    assert_eq!(agents[0].client_name, "ClaudeCode");

    let fav = FaviconDbStore::new(mgr.favicons_db_path()).unwrap();
    fav.save_icon("github.com", false, &[1, 2, 3, 4]);
    fav.save_icon("github.com", true, &[5, 6, 7, 8]);
    assert_eq!(fav.get_icon("github.com", true).as_deref(), Some([5, 6, 7, 8].as_slice()));
    assert_eq!(fav.get_icon("github.com", false).as_deref(), Some([1, 2, 3, 4].as_slice()));

    let _ = std::fs::remove_dir_all(root);
}

#[test]
fn browser_importer_chromium_bookmarks_and_arc_sidebar() {
    let json = r#"{
      "roots": {
        "bookmark_bar": {
          "type": "folder",
          "name": "Bookmarks bar",
          "children": [
            { "type": "url", "name": "Rust", "url": "https://rust-lang.org/" }
          ]
        }
      }
    }"#;
    let bm: BookmarkNode = BrowserImportService::parse_chromium_bookmarks(json);
    assert_eq!(bm.children.len(), 1);
    assert_eq!(bm.children[0].children[0].title, "Rust");

    let arc = r#"{
      "sidebar": {
        "containers": [
          { "spaces": [ "id1", { "title": "Work" }, "id2", { "title": "Research" } ] }
        ]
      }
    }"#;
    let (spaces, _, _) = BrowserImportService::parse_arc_sidebar(arc, Uuid::new_v4());
    assert_eq!(spaces.len(), 2);
    assert_eq!(spaces[0].name, "Work");
    assert_eq!(spaces[1].name, "Research");
}

#[test]
fn tab_item_loading_and_error_fields_are_backwards_compatible() {
    let sp = Uuid::new_v4();
    let mut tab = TabItem::new(sp, "https://example.com");
    assert!(!tab.is_loading);
    assert!(tab.load_error.is_none());

    tab.is_loading = true;
    tab.load_error = Some("Uh-oh! We can't reach that site right now.".to_string());
    let mut json_val: serde_json::Value = serde_json::to_value(&tab).unwrap();
    assert_eq!(json_val["isLoading"], serde_json::json!(true));
    assert_eq!(
        json_val["loadError"],
        serde_json::json!("Uh-oh! We can't reach that site right now.")
    );

    let obj = json_val.as_object_mut().unwrap();
    obj.remove("isLoading");
    obj.remove("loadError");
    let restored: TabItem = serde_json::from_value(json_val).unwrap();
    assert!(!restored.is_loading);
    assert!(restored.load_error.is_none());
}

#[test]
fn sqlite_schema_migration_and_backup_restore_preserve_legacy_json() {
    use brex_core::models::Space;
    use brex_data::sqlite::CURRENT_SCHEMA_VERSION;
    use brex_data::stores::AtomicJsonStore;

    let root = std::env::temp_dir().join(format!("brex_mig_{}", Uuid::new_v4()));
    let prof = Profile::default();
    let pdir = root.join("Profiles").join(prof.id.hyphenated().to_string());
    std::fs::create_dir_all(&pdir).unwrap();

    AtomicJsonStore::save(&root.join("profiles.json"), &vec![prof.clone()]).unwrap();
    let mut sp = Space::new(prof.id, "Migrated Space");
    sp.contrast_level = 9;
    AtomicJsonStore::save(&pdir.join("spaces.json"), &vec![sp.clone()]).unwrap();
    let mut tab = TabItem::new(sp.id, "https://example.org");
    tab.title = "Migrated Tab".into();
    AtomicJsonStore::save(&pdir.join("session.json"), &vec![tab.clone()]).unwrap();

    // First initialization auto-migrates legacy JSON -> brexsearch.db & backs up legacy JSON
    let mgr = ProfileDataManager::new(Some(root.clone()));
    let db = mgr.db().expect("SQLite DB opened");
    assert_eq!(db.schema_version().unwrap(), CURRENT_SCHEMA_VERSION);
    assert!(root.join("legacy_json_backup").join("profiles.json").is_file());

    let loaded_snap = db.load_profile_snapshot(prof.id).unwrap().expect("migrated snapshot");
    assert_eq!(loaded_snap.spaces[0].name, "Migrated Space");
    assert_eq!(loaded_snap.spaces[0].contrast_level, 9);
    assert_eq!(loaded_snap.tabs[0].url, "https://example.org");

    let backup_file = root.join("backups").join("brex.bak.db");
    mgr.backup_database(&backup_file).unwrap();
    assert!(backup_file.is_file());

    // Mutate DB then restore from backup
    let mut empty_snap = loaded_snap.clone();
    empty_snap.tabs.clear();
    mgr.save_profile_snapshot(prof.id, &empty_snap);
    assert!(db.load_profile_snapshot(prof.id).unwrap().unwrap().tabs.is_empty());

    mgr.restore_database(&backup_file).unwrap();
    let restored = db.load_profile_snapshot(prof.id).unwrap().unwrap();
    assert_eq!(restored.tabs.len(), 1);
    assert_eq!(restored.tabs[0].title, "Migrated Tab");

    let _ = std::fs::remove_dir_all(&root);
}
