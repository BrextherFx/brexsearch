pub use brex_core::security::{
    ClickTrackerStripper, PromptInjectionDetector, ShieldRuleEngine, UrlClassifier,
};
pub use brex_data::stores::VaultStore;
pub use brex_win::hello::{HelloVerificationResult, WindowsHelloService};
pub use brex_win::security::{AgentClientIdentity, AuthenticodeVerifier};

use brex_core::models::{PermissionChoice, SitePermissionRecord};

/// Strict Content Security Policy enforced on the privileged `brex://app/` shell origin.
pub const SHELL_ORIGIN_CSP: &str = "default-src 'self' brex:; script-src 'self' brex:; style-src 'self' 'unsafe-inline' brex:; img-src 'self' brex: data: blob: https:; font-src 'self' brex: data:; connect-src 'self' brex:";

/// Evaluates whether a permission request for `origin` should auto-allow, block, or prompt.
pub fn resolve_site_permission(
    records: &[SitePermissionRecord],
    origin: &str,
    kind: &str,
    allow_prompts: bool,
) -> PermissionChoice {
    let normalized = origin.trim().to_ascii_lowercase();
    if let Some(rec) = records
        .iter()
        .find(|r| r.origin.trim().eq_ignore_ascii_case(&normalized))
    {
        return match kind {
            "camera" => rec.camera,
            "microphone" => rec.microphone,
            "location" => rec.location,
            "notifications" => rec.notifications,
            "popups" => rec.popups,
            _ => PermissionChoice::Ask,
        };
    }
    if kind == "notifications" && !allow_prompts {
        PermissionChoice::Block
    } else {
        PermissionChoice::Ask
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_site_permissions_and_gating_policy() {
        let mut rec = SitePermissionRecord::new("https://meet.example.com");
        rec.camera = PermissionChoice::Allow;
        rec.notifications = PermissionChoice::Block;

        assert_eq!(
            resolve_site_permission(&[rec.clone()], "https://meet.example.com", "camera", true),
            PermissionChoice::Allow
        );
        assert_eq!(
            resolve_site_permission(&[rec.clone()], "https://meet.example.com", "notifications", true),
            PermissionChoice::Block
        );
        assert_eq!(
            resolve_site_permission(&[], "https://news.example.com", "notifications", false),
            PermissionChoice::Block
        );
    }
}
