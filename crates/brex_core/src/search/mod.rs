use std::collections::HashMap;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::commands::BrowserCommand;
use crate::models::{
    AppSettings, BookmarkNode, HistoryVisit, KeywordShortcut, SearchSite, TabItem,
};
use crate::security::UrlClassifier;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SuggestionKind {
    Command,
    OpenTab,
    PinnedTab,
    Bookmark,
    Visited,
    Search,
    SiteSearch,
    Suggested,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OmniboxSuggestion {
    pub kind: SuggestionKind,
    pub title: String,
    pub subtitle: String,
    pub target: String,
    pub score: f64,
    pub tab_id: Option<Uuid>,
    pub command_id: Option<String>,
}

pub struct OmniboxRanker;

impl OmniboxRanker {
    pub fn default_search_sites() -> Vec<SearchSite> {
        vec![
            SearchSite { name: "Reddit".into(), host: "reddit.com".into(), template: "https://www.reddit.com/search/?q=%s".into(), aliases: vec!["red".into(), "reddit".into()] },
            SearchSite { name: "YouTube".into(), host: "youtube.com".into(), template: "https://www.youtube.com/results?search_query=%s".into(), aliases: vec!["yt".into(), "youtube".into()] },
            SearchSite { name: "X".into(), host: "x.com".into(), template: "https://x.com/search?q=%s".into(), aliases: vec!["x".into(), "twitter".into()] },
            SearchSite { name: "ChatGPT".into(), host: "chatgpt.com".into(), template: "https://chatgpt.com/?q=%s".into(), aliases: vec!["gpt".into(), "chatgpt".into()] },
            SearchSite { name: "Claude".into(), host: "claude.ai".into(), template: "https://claude.ai/new?q=%s".into(), aliases: vec!["claude".into()] },
            SearchSite { name: "Perplexity".into(), host: "perplexity.ai".into(), template: "https://www.perplexity.ai/search?q=%s".into(), aliases: vec!["pplx".into(), "perplexity".into()] },
            SearchSite { name: "Wikipedia".into(), host: "en.wikipedia.org".into(), template: "https://en.wikipedia.org/w/index.php?search=%s".into(), aliases: vec!["wiki".into(), "wikipedia".into()] },
            SearchSite { name: "GitHub".into(), host: "github.com".into(), template: "https://github.com/search?q=%s".into(), aliases: vec!["gh".into(), "github".into()] },
            SearchSite { name: "Stack Overflow".into(), host: "stackoverflow.com".into(), template: "https://stackoverflow.com/search?q=%s".into(), aliases: vec!["so".into(), "stackoverflow".into()] },
            SearchSite { name: "MDN".into(), host: "developer.mozilla.org".into(), template: "https://developer.mozilla.org/search?q=%s".into(), aliases: vec!["mdn".into()] },
            SearchSite { name: "Google Maps".into(), host: "google.com".into(), template: "https://www.google.com/maps/search/%s".into(), aliases: vec!["maps".into(), "gmaps".into()] },
            SearchSite { name: "IMDb".into(), host: "imdb.com".into(), template: "https://www.imdb.com/find/?q=%s".into(), aliases: vec!["imdb".into()] },
            SearchSite { name: "Spotify".into(), host: "open.spotify.com".into(), template: "https://open.spotify.com/search/%s".into(), aliases: vec!["spotify".into()] },
            SearchSite { name: "Figma Community".into(), host: "figma.com".into(), template: "https://www.figma.com/community/search?resource_type=mixed&sort_by=relevancy&query=%s".into(), aliases: vec!["figma".into()] },
        ]
    }

    pub fn match_site_prefix(
        query: &str,
        sites: &[SearchSite],
        custom_keywords: &[KeywordShortcut],
    ) -> Option<SearchSite> {
        let trimmed = query.trim_start();
        let head = match trimmed.find(' ') {
            Some(idx) => &trimmed[..idx],
            None => trimmed,
        };
        if head.is_empty() {
            return None;
        }
        for kw in custom_keywords {
            if kw.keyword.eq_ignore_ascii_case(head) {
                return Some(SearchSite {
                    name: kw.keyword.clone(),
                    host: kw.keyword.clone(),
                    template: kw.template.clone(),
                    aliases: vec![kw.keyword.clone()],
                });
            }
        }
        for site in sites {
            if site.aliases.iter().any(|a| a.eq_ignore_ascii_case(head)) {
                return Some(site.clone());
            }
        }
        None
    }

    pub fn rank(
        query: &str,
        open_tabs: &[TabItem],
        bookmarks_root: &BookmarkNode,
        history: &[HistoryVisit],
        commands: &[BrowserCommand],
        settings: &AppSettings,
        is_private_tab: bool,
        engine_suggestions: Option<&[String]>,
    ) -> Vec<OmniboxSuggestion> {
        let mut results = Vec::new();
        let q = query.trim();

        if q.is_empty() {
            if !is_private_tab {
                let open_urls: std::collections::HashSet<String> = open_tabs
                    .iter()
                    .map(|t| t.url.to_ascii_lowercase())
                    .collect();
                let mut sorted_hist: Vec<&HistoryVisit> = history.iter().collect();
                sorted_hist.sort_by(|a, b| b.last_visited_utc.cmp(&a.last_visited_utc));
                for v in sorted_hist {
                    if open_urls.contains(&v.url.to_ascii_lowercase()) {
                        continue;
                    }
                    let title = if v.title.trim().is_empty() {
                        v.url.clone()
                    } else {
                        v.title.clone()
                    };
                    results.push(OmniboxSuggestion {
                        kind: SuggestionKind::Visited,
                        title,
                        subtitle: v.url.clone(),
                        target: v.url.clone(),
                        score: 10.0,
                        tab_id: None,
                        command_id: None,
                    });
                    if results.len() >= 3 {
                        break;
                    }
                }
            }
            return results;
        }

        let cmd_only = q.starts_with('>');
        let cmd_q = q.trim_start_matches('>').trim();

        if cmd_only {
            for cmd in commands {
                let score = if cmd_q.is_empty() {
                    10.0
                } else {
                    Self::score_match(cmd_q, cmd.title, cmd.id)
                };
                if score > 0.0 {
                    results.push(OmniboxSuggestion {
                        kind: SuggestionKind::Command,
                        title: cmd.title.to_string(),
                        subtitle: cmd.section.to_string(),
                        target: cmd.id.to_string(),
                        score: score + 300.0,
                        tab_id: None,
                        command_id: Some(cmd.id.to_string()),
                    });
                }
            }
            results.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal));
            results.truncate(12);
            return results;
        }

        // 1. Open & Pinned tabs (ignore blank New Tab placeholders)
        for tab in open_tabs {
            let low_u = tab.url.trim().to_ascii_lowercase();
            if low_u.is_empty() || low_u.starts_with("search://newtab") {
                continue;
            }
            let score = Self::score_match(q, tab.display_title(), &tab.url);
            if score > 0.0 {
                results.push(OmniboxSuggestion {
                    kind: if tab.is_pinned {
                        SuggestionKind::PinnedTab
                    } else {
                        SuggestionKind::OpenTab
                    },
                    title: tab.display_title().to_string(),
                    subtitle: tab.url.clone(),
                    target: tab.url.clone(),
                    score: score + if tab.is_pinned { 105.0 } else { 115.0 },
                    tab_id: Some(tab.id),
                    command_id: None,
                });
            }
        }

        // 2. Built-in Search Site prefix shortcuts (e.g., `yt rust`, `gh tokio`)
        if let Some(site) = Self::match_site_prefix(q, &Self::default_search_sites(), &[]) {
            if let Some(sp_idx) = q.find(' ') {
                let term = q[sp_idx + 1..].trim();
                if !term.is_empty() {
                    let enc: String = url::form_urlencoded::byte_serialize(term.as_bytes()).collect();
                    let target = site.template.replace("%s", &enc);
                    results.push(OmniboxSuggestion {
                        kind: SuggestionKind::SiteSearch,
                        title: format!("Search {} for \"{term}\"", site.name),
                        subtitle: target.clone(),
                        target,
                        score: 450.0,
                        tab_id: None,
                        command_id: None,
                    });
                }
            }
        }

        // 3. Commands (require >= 2 chars when not using '>' prefix so single letters never hijack web search)
        if q.chars().count() >= 2 {
            let mut cmd_hits = 0usize;
            for cmd in commands {
                let score = Self::score_match(q, cmd.title, cmd.id);
                if score > 0.0 {
                    results.push(OmniboxSuggestion {
                        kind: SuggestionKind::Command,
                        title: cmd.title.to_string(),
                        subtitle: cmd.section.to_string(),
                        target: cmd.id.to_string(),
                        score: score + 18.0,
                        tab_id: None,
                        command_id: Some(cmd.id.to_string()),
                    });
                    cmd_hits += 1;
                    if cmd_hits >= 4 {
                        break;
                    }
                }
            }
        }

        // 4. Bookmarks
        let mut flat_bm = Vec::new();
        Self::flatten_bookmarks(bookmarks_root, &mut flat_bm);
        for bm in flat_bm {
            if let Some(ref url) = bm.url {
                if url.is_empty() {
                    continue;
                }
                let score = Self::score_match(q, &bm.title, url);
                if score > 0.0 {
                    results.push(OmniboxSuggestion {
                        kind: SuggestionKind::Bookmark,
                        title: bm.title.clone(),
                        subtitle: url.clone(),
                        target: url.clone(),
                        score: score + 65.0,
                        tab_id: None,
                        command_id: None,
                    });
                }
            }
        }

        // 5. History
        let now = Utc::now();
        for h in history {
            let score = Self::score_match(q, &h.title, &h.url);
            if score > 0.0 {
                let age_days = (now - h.last_visited_utc).num_seconds() as f64 / 86400.0;
                let recency_boost = (20.0 - age_days.max(0.0) * 0.5).max(0.0);
                let freq_boost = (((h.count as f64) + 1.0).log2() * 5.0).min(25.0);
                let title = if h.title.trim().is_empty() {
                    h.url.clone()
                } else {
                    h.title.clone()
                };
                results.push(OmniboxSuggestion {
                    kind: SuggestionKind::Visited,
                    title,
                    subtitle: h.url.clone(),
                    target: h.url.clone(),
                    score: score + recency_boost + freq_boost,
                    tab_id: None,
                    command_id: None,
                });
            }
        }

        // Deduplicate by target
        let mut dedup_map: HashMap<String, OmniboxSuggestion> = HashMap::new();
        for item in results {
            let key = if item.kind == SuggestionKind::Command {
                format!("cmd:{}", item.command_id.as_deref().unwrap_or(""))
            } else {
                format!("url:{}", item.target.to_ascii_lowercase())
            };
            match dedup_map.get(&key) {
                Some(existing) if existing.score >= item.score => {}
                _ => {
                    dedup_map.insert(key, item);
                }
            }
        }
        let mut deduped: Vec<OmniboxSuggestion> = dedup_map.into_values().collect();
        deduped.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal));
        deduped.truncate(8);

        let curated_sites: &[(&str, &str)] = &[
            ("youtube.com", "YouTube"),
            ("github.com", "GitHub"),
            ("google.com", "Google"),
            ("gmail.com", "Gmail"),
            ("chatgpt.com", "ChatGPT"),
            ("reddit.com", "Reddit"),
            ("wikipedia.org", "Wikipedia"),
            ("notion.so", "Notion"),
            ("figma.com", "Figma"),
            ("stackoverflow.com", "Stack Overflow"),
            ("x.com", "X"),
            ("linkedin.com", "LinkedIn"),
        ];

        // 6. Curated domain prefix autotype hints (when not already in local results)
        let q_low = q.to_ascii_lowercase();
        if q_low.len() >= 2 && !q_low.contains(' ') {
            for (idx, &(domain, label)) in curated_sites.iter().enumerate() {
                if domain.starts_with(&q_low) || label.to_ascii_lowercase().starts_with(&q_low) {
                    let target = format!("https://www.{domain}");
                    if !deduped.iter().any(|r| r.target.eq_ignore_ascii_case(&target) || r.target.eq_ignore_ascii_case(&format!("https://{domain}"))) {
                        deduped.push(OmniboxSuggestion {
                            kind: SuggestionKind::Visited,
                            title: domain.to_string(),
                            subtitle: label.to_string(),
                            target,
                            score: 62.0 - idx as f64,
                            tab_id: None,
                            command_id: None,
                        });
                    }
                }
            }
        }

        // 7. Live search engine autotype suggestions
        if let Some(sugs) = engine_suggestions {
            if !is_private_tab {
                for (idx, sug) in sugs.iter().take(6).enumerate() {
                    if sug.trim().is_empty() || sug.eq_ignore_ascii_case(q) {
                        continue;
                    }
                    let url = UrlClassifier::build_search_url(
                        settings.search_engine,
                        sug,
                        Some(&settings.custom_search_template),
                    );
                    deduped.push(OmniboxSuggestion {
                        kind: SuggestionKind::Suggested,
                        title: sug.clone(),
                        subtitle: format!("Search suggestion · {}", settings.search_engine),
                        target: url,
                        score: 78.0 - (idx as f64 * 2.0),
                        tab_id: None,
                        command_id: None,
                    });
                }
            }
        }

        // 8. Direct URL / Default Web Search (ranked cleanly so search or exact address stays at the top)
        if let Some(nav_url) = UrlClassifier::try_normalize_navigable_url(q, settings.try_https_first)
        {
            deduped.insert(
                0,
                OmniboxSuggestion {
                    kind: SuggestionKind::Visited,
                    title: nav_url.clone(),
                    subtitle: "Open address".to_string(),
                    target: nav_url,
                    score: 999.0,
                    tab_id: None,
                    command_id: None,
                },
            );
        } else {
            let search_url = UrlClassifier::build_search_url(
                settings.search_engine,
                q,
                Some(&settings.custom_search_template),
            );
            let search_score = if settings.return_takes_top_suggestion {
                42.0
            } else {
                90.0
            };
            deduped.push(OmniboxSuggestion {
                kind: SuggestionKind::Search,
                title: format!("Search {} for \"{q}\"", settings.search_engine),
                subtitle: search_url.clone(),
                target: search_url,
                score: search_score,
                tab_id: None,
                command_id: None,
            });
            deduped.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal));
        }

        deduped.truncate(10);
        deduped
    }

    fn flatten_bookmarks<'a>(node: &'a BookmarkNode, out: &mut Vec<&'a BookmarkNode>) {
        for child in &node.children {
            if !child.is_folder() {
                out.push(child);
            } else {
                Self::flatten_bookmarks(child, out);
            }
        }
    }

    pub fn score_match(query: &str, title: &str, url: &str) -> f64 {
        let terms: Vec<&str> = query.split_whitespace().collect();
        if terms.is_empty() {
            return 0.0;
        }
        let title_lower = title.to_ascii_lowercase();
        let url_lower = url.to_ascii_lowercase();
        let mut total = 0.0;

        for raw_term in terms {
            let term = raw_term.to_ascii_lowercase();
            if title_lower.starts_with(&term) {
                total += 35.0;
            } else if title_lower.contains(&term) {
                total += 22.0;
            } else if url_lower.contains(&term) {
                total += 16.0;
            } else if term.chars().count() >= 4 && Self::fuzzy_contains(&title_lower, &term) {
                total += 9.0;
            } else {
                return 0.0;
            }
        }
        total
    }

    fn fuzzy_contains(haystack: &str, needle: &str) -> bool {
        let needle_chars: Vec<char> = needle.chars().collect();
        for word in haystack.split([' ', '-', '_', '/', '.']) {
            if word.is_empty() {
                continue;
            }
            let wchars: Vec<char> = word.chars().collect();
            if (wchars.len() as isize - needle_chars.len() as isize).abs() > 1 {
                continue;
            }
            if Self::levenshtein_max_one(&wchars, &needle_chars) {
                return true;
            }
        }
        false
    }

    fn levenshtein_max_one(a: &[char], b: &[char]) -> bool {
        let (mut i, mut j, mut edits) = (0usize, 0usize, 0u8);
        while i < a.len() && j < b.len() {
            if a[i] == b[j] {
                i += 1;
                j += 1;
                continue;
            }
            edits += 1;
            if edits > 1 {
                return false;
            }
            if a.len() > b.len() {
                i += 1;
            } else if b.len() > a.len() {
                j += 1;
            } else {
                i += 1;
                j += 1;
            }
        }
        if i < a.len() || j < b.len() {
            edits += 1;
        }
        edits <= 1
    }
}
