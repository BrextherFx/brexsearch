# BrexSearch Development Roadmap (Rust Windows Port)

| Phase | Scope | Key Deliverables | Status |
|---|---|---|---|
| **Phase 1** | Reconnaissance of `Search.dmg` (`Search.app` 1.0.22) | `REA_REPORT.md`, `FEATURE_INVENTORY.md`, `UI_INVENTORY.md`, `TECHNICAL_ARCHITECTURE.md`, `UNKNOWN_BEHAVIOURS.md` | Done |
| **Phase 2** | Behaviour Spec & Rust Architecture | `BEHAVIOUR_SPECIFICATION.md`, `WINDOWS_ARCHITECTURE.md`, `UI_MAPPING.md`, `DEVELOPMENT_ROADMAP.md` | Done |
| **Phase 3** | `brex_core` Domain, Parsing, Security & Ranking | Models, `AppSettings`, `OkLabColor`, `CommandRegistry`, `OmniboxRanker`, `ShieldRuleEngine`, `ClickTrackerStripper`, `UrlClassifier`, `PromptInjectionDetector`, Codecs + 7 Unit Tests | Done |
| **Phase 4** | `brex_data` Persistence, SQLite, Vault & Importers | `AtomicJsonStore`, `VaultStore`, `FaviconDbStore`, `ProfileDataManager`, Multi-browser `BrowserImportService` + 2 Integration Tests | Done |
| **Phase 5** | `brex_services` Async Backend Engines | `AiClient` SSE streaming, `SearchSuggester`, `LiveFolderPoller`, `ExtensionService`, `TabLifecyclePolicy`, `FolderSyncService` + 4 Unit Tests | Done |
| **Phase 6** | `brex_win` Native Win32 Integrations & Scripts | DPAPI, Windows Hello, Global Hotkey, SingleInstance Pipe, Agent Named Pipe (`\\.\pipe\SearchAgent`), Authenticode, Power monitor, HKCU Protocol registration, Screenshot watcher, 16 embedded JS/CSS scripts + 3 Tests | Done |
| **Phase 7** | `brex_app` Multi-WebView2 Shell & Complete UI | Native Win32 DWM Chrome, Multi-pane Split Stage, Per-Space isolated profiles, Full HTML/CSS/SVG UI (`Sidebar`, `TopStrip`, `HomeNewTab`, `Omnibox`, `TabSwitcher`, `Settings` 12 sections, `AI Panel`, `SiteCard`, `Peek`, `FindBar`, Internal Pages), `LittleWindow`, `FloatWindow`, `GlobalLauncher` + 2 Tests + Live Visual QA | Done |
| **Phase 8** | QA, Live Verification & Release Engineering | 18/18 workspace tests, live launch/IPC/`WM_CLOSE` verification, `TEST_PLAN.md`, `TEST_RESULTS.md`, `BUG_REPORT.md`, `COMPATIBILITY_REPORT.md`, `BrexSearch.exe`, Inno Setup installer, Portable ZIP, SHA-256 checksums, Build & Install Guides | Done |
