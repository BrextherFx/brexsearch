use brex_core::models::SearchEngineKind;
use brex_core::security::UrlClassifier;
use serde_json::Value;

pub struct SearchSuggester {
    http: reqwest::Client,
}

impl Default for SearchSuggester {
    fn default() -> Self {
        Self::new()
    }
}

impl SearchSuggester {
    pub fn new() -> Self {
        let http = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(3))
            .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/134.0.0.0 Safari/537.36")
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());
        Self { http }
    }

    pub async fn suggest(
        &self,
        engine: SearchEngineKind,
        query: &str,
        custom_suggest_template: Option<&str>,
    ) -> Vec<String> {
        if query.trim().is_empty() {
            return Vec::new();
        }
        let Some(url) = UrlClassifier::build_suggest_url(engine, query, custom_suggest_template) else {
            return Vec::new();
        };
        let Ok(resp) = self
            .http
            .get(url)
            .header("Accept", "application/json, text/javascript;q=0.9")
            .send()
            .await
        else {
            return Vec::new();
        };
        if !resp.status().is_success() {
            return Vec::new();
        }
        let Ok(text) = resp.text().await else {
            return Vec::new();
        };
        Self::parse_opensearch_suggestions(&text)
    }

    pub fn parse_opensearch_suggestions(json: &str) -> Vec<String> {
        let mut out = Vec::new();
        let Ok(val) = serde_json::from_str::<Value>(json) else {
            return out;
        };
        let Some(arr) = val.as_array() else {
            return out;
        };
        if arr.len() >= 2 {
            if let Some(sub) = arr[1].as_array() {
                for el in sub {
                    if let Some(s) = el.as_str() {
                        if !s.trim().is_empty() {
                            out.push(s.to_string());
                        }
                    }
                }
                return out;
            }
        }
        for el in arr {
            if let Some(phrase) = el.get("phrase").and_then(|p| p.as_str()) {
                if !phrase.trim().is_empty() {
                    out.push(phrase.to_string());
                }
            }
        }
        out
    }
}
