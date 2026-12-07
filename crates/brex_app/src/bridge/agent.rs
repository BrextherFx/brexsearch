//! Coding-agent browser bridge implementation with Authenticode + interactive consent.


use brex_core::models::TabItem;
use brex_core::security::UrlClassifier;
use brex_win::ipc::{
    AgentBrowserBridge, AgentConsentDecision, AgentConsentPromptResult, AgentPageSnapshot,
    AgentTabSummary,
};
use brex_win::security::AgentClientIdentity;
use tokio::sync::oneshot;
use uuid::Uuid;

use super::*;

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

