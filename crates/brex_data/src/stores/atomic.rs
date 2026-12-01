use std::fs;
use std::io::Write;
use std::path::Path;
use std::sync::Mutex;
use serde::de::DeserializeOwned;
use serde::Serialize;
use uuid::Uuid;

static FILE_LOCK: Mutex<()> = Mutex::new(());

pub struct AtomicJsonStore;

impl AtomicJsonStore {
    pub fn load_or_default<T, F>(path: &Path, fallback: F) -> T
    where
        T: DeserializeOwned,
        F: FnOnce() -> T,
    {
        let Ok(json) = fs::read_to_string(path) else {
            return fallback();
        };
        let clean = json.trim_start_matches('\u{FEFF}').trim();
        if clean.is_empty() {
            return fallback();
        }
        serde_json::from_str(clean).unwrap_or_else(|_| fallback())
    }

    pub fn save<T: Serialize>(path: &Path, value: &T) -> anyhow::Result<()> {
        if let Some(dir) = path.parent() {
            fs::create_dir_all(dir)?;
        }
        let json = serde_json::to_string_pretty(value)?;
        let tmp_name = format!(
            "{}.tmp.{}",
            path.file_name().and_then(|n| n.to_str()).unwrap_or("data"),
            Uuid::new_v4().simple()
        );
        let tmp_path = path.with_file_name(tmp_name);

        let _guard = FILE_LOCK.lock().unwrap();
        {
            let mut file = fs::File::create(&tmp_path)?;
            file.write_all(json.as_bytes())?;
            file.sync_all()?;
        }
        if fs::rename(&tmp_path, path).is_err() {
            // Fallback on Windows if destination exists cleanly
            let _ = fs::remove_file(path);
            fs::rename(&tmp_path, path)?;
        }
        Ok(())
    }
}
