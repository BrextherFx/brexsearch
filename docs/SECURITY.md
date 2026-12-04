# Security, Privacy & Isolation Architecture

BrexSearch 2.0 implements defense-in-depth separation between the privileged application shell, external web pages, local credential storage, and external automation clients.

## 1. Two-Tier Bridge Separation (`brexChrome` vs. `brexPage`)

- **Privileged Bridge (`window.brexChrome`):** Injected in `BrexRenderProcessHandler::on_context_created` (`crates/brex_chromium/src/app.rs`) **exclusively** when the frame URL starts with `brex://app/`. Only this origin can modify settings, invoke profile/tab commands, trigger updates, or open dialogs.
- **Untrusted Web Bridge (`window.brexPage`):** Injected only into non-shell `main_frame` contexts. Every incoming message on `MSG_PAGE` is validated by `PageBridgeMessage::parse_json` (`crates/brex_ipc`) against a `32 KiB` size cap and strict schema enum (`hover_link`, `peek_link`, `split_link`, `nav_back`, `veil_pick`, `veil_done`, `media_state`, `draft_state`, `read_progress`, `credentials_submit`). Any attempt from a web page to invoke privileged shell actions, `javascript:` URIs, or `file://` URLs is rejected cleanly (verified by `test_page_message_sandbox_blocks_privileged_actions_and_validates_urls`).

## 2. Chromium Sandbox & CSP

- **Process Sandboxing:** `BrexSearch.exe` (`bootstrap.exe`) passes non-null `sandbox_info` to `RunWinMain`, enabling Chromium's Windows sandbox across renderer, GPU, and network utility processes.
- **Shell Content Security Policy (`brex_security::SHELL_ORIGIN_CSP`):** Enforces `default-src 'self' brex:; script-src 'self' brex:; style-src 'self' 'unsafe-inline' brex:; connect-src 'self' brex:` on all shell responses.

## 3. Cookie & Storage Isolation

`brex_browser::compute_storage_key` isolates storage contexts inside CEF:

- **Private / Incognito Tabs:** Ephemeral in-memory `CefRequestContext` (`cache_path` omitted) — zero cookies, cache, or history persisted.
- **Isolated Spaces:** Spaces with `shares_sign_ins = false` bind a distinct `profile_<id>_space_<space_id>` `CefRequestContext`, isolating accounts across work and personal Spaces.
- **Multi-Profile Separation:** Each Profile writes relational state under its own foreign-keyed `profile_id` row set and gets a dedicated CEF storage key.

## 4. Network & Content Privacy (`BrexResourceRequestHandler` & `brex_security`)

- **BrexSearch Shield:** Evaluates `ShieldRuleEngine` against third-party ad/tracker domains (plus YouTube ad endpoints while preserving first-party content) and tracks per-tab blocked counts.
- **Click-Tracker Stripping:** Removes known tracking query parameters (`fbclid`, `gclid`, `msclkid`, etc.) before request dispatch.
- **HTTPS-First & Global Privacy Control:** Upgrades insecure `http://` URLs when enabled (`UrlClassifier::try_upgrade_https`) and sends `Sec-GPC: 1`.
- **Prompt Injection Detection:** `PromptInjectionDetector` scans extracted web text before handing page context to AI providers and surfaces a warning badge in `AiSidePanel`.

## 5. Secrets & Coding Agent Trust

- **Passwords & AI Keys:** Encrypted with Windows **DPAPI** (`CryptProtectData`) inside `%LOCALAPPDATA%\BrexSearch\vault.dat` (`VaultStore`), gated optionally behind Windows Hello verification (`WindowsHelloService`).
- **Signed Agent Named Pipe (`AuthenticodeVerifier`):** External coding/AI automation tools connecting over Named Pipe undergo executable Authenticode signature inspection (`verify_file`) and interactive user consent queueing (`ConsentModal`) before accessing active tab snapshots or actions.
