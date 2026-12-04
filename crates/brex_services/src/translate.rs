use std::time::Duration;

/// Modular page translation provider supporting fast HTTPS translation with graceful local fallback.
pub struct TranslationService {
    http: reqwest::Client,
}

impl Default for TranslationService {
    fn default() -> Self {
        Self::new()
    }
}

impl TranslationService {
    pub fn new() -> Self {
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(12))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());
        Self { http }
    }

    pub fn language_display_name(code: &str) -> &'static str {
        match code.trim().to_ascii_lowercase().as_str() {
            "en" => "English",
            "es" => "Spanish",
            "fr" => "French",
            "de" => "German",
            "ja" => "Japanese",
            "hi" => "Hindi",
            _ => "Target Language",
        }
    }

    pub async fn translate_excerpt(&self, text: &str, target_lang: &str) -> String {
        let trimmed = text.trim();
        if trimmed.is_empty() {
            return String::new();
        }
        let sample: String = trimmed.chars().take(2400).collect();
        let lang = if target_lang.trim().is_empty() {
            "en"
        } else {
            target_lang.trim()
        };

        let url = format!(
            "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl={}&dt=t&q={}",
            url::form_urlencoded::byte_serialize(lang.as_bytes()).collect::<String>(),
            url::form_urlencoded::byte_serialize(sample.as_bytes()).collect::<String>(),
        );

        if let Ok(resp) = self.http.get(&url).send().await {
            if resp.status().is_success() {
                if let Ok(val) = resp.json::<serde_json::Value>().await {
                    if let Some(arr) = val.get(0).and_then(|v| v.as_array()) {
                        let mut out = String::new();
                        for seg in arr {
                            if let Some(t) = seg.get(0).and_then(|s| s.as_str()) {
                                out.push_str(t);
                            }
                        }
                        if !out.trim().is_empty() {
                            return out;
                        }
                    }
                }
            }
        }

        // Offline/network-blocked graceful fallback summary
        format!(
            "[Translation ({}) unavailable offline — showing page text]\n\n{}",
            Self::language_display_name(lang),
            sample
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_supported_language_names_and_empty_input() {
        assert_eq!(TranslationService::language_display_name("es"), "Spanish");
        assert_eq!(TranslationService::language_display_name("ja"), "Japanese");
        let rt = tokio::runtime::Runtime::new().unwrap();
        let out = rt.block_on(TranslationService::new().translate_excerpt("   ", "fr"));
        assert!(out.is_empty());
    }
}
