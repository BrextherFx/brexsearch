pub use brex_services::extensions::ExtensionService;

use brex_core::models::{ExtensionInfo, SiteAccessMode};

/// Evaluates whether an extension's content scripts are permitted on `target_url`.
pub fn is_extension_active_for_url(ext: &ExtensionInfo, target_url: &str, is_private: bool) -> bool {
    if !ext.enabled {
        return false;
    }
    if is_private && !ext.allow_in_private {
        return false;
    }
    if ext.site_access_mode == SiteAccessMode::All {
        return true;
    }
    if ext.site_access_mode == SiteAccessMode::Click {
        return false;
    }
    let host = url::Url::parse(target_url)
        .ok()
        .and_then(|u| u.host_str().map(|s| s.to_ascii_lowercase()))
        .unwrap_or_default();
    if host.is_empty() {
        return false;
    }
    ext.allowed_hosts.iter().any(|allowed| {
        let low = allowed.trim().to_ascii_lowercase();
        host == low || host.ends_with(&format!(".{low}"))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn enforces_private_and_site_access_policies() {
        let ext = ExtensionInfo {
            id: "ext-1".into(),
            name: "Style Helper".into(),
            version: "1.0.0".into(),
            description: String::new(),
            enabled: true,
            pinned: false,
            allow_in_private: false,
            from_store: false,
            install_path: String::new(),
            site_access_mode: SiteAccessMode::Some,
            allowed_hosts: vec!["github.com".into()],
            permissions: Vec::new(),
            host_permissions: Vec::new(),
            default_popup: None,
            new_tab_override: None,
            content_scripts: Vec::new(),
            dnr_rule_paths: Vec::new(),
            error_message: None,
        };
        assert!(is_extension_active_for_url(&ext, "https://docs.github.com/en", false));
        assert!(!is_extension_active_for_url(&ext, "https://example.com", false));
        assert!(!is_extension_active_for_url(&ext, "https://github.com", true));
    }
}
