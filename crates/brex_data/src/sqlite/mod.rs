use std::fs;
use std::path::{Path, PathBuf};
use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};

pub mod browser_db;
pub use browser_db::{BrowserDatabase, CURRENT_SCHEMA_VERSION};

pub struct FaviconDbStore {
    db_path: PathBuf,
}

impl FaviconDbStore {
    pub fn new(db_path: impl AsRef<Path>) -> anyhow::Result<Self> {
        let p = db_path.as_ref().to_path_buf();
        if let Some(dir) = p.parent() {
            fs::create_dir_all(dir)?;
        }
        let store = Self { db_path: p };
        store.ensure_schema()?;
        Ok(store)
    }

    fn open(&self) -> anyhow::Result<Connection> {
        Ok(Connection::open(&self.db_path)?)
    }

    fn ensure_schema(&self) -> anyhow::Result<()> {
        let conn = self.open()?;
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS favicons (
                host TEXT NOT NULL,
                theme TEXT NOT NULL,
                image_data BLOB NOT NULL,
                updated_utc INTEGER NOT NULL,
                PRIMARY KEY (host, theme)
            );",
        )?;
        Ok(())
    }

    pub fn save_icon(&self, host: &str, dark_variant: bool, image_bytes: &[u8]) {
        if host.trim().is_empty() || image_bytes.is_empty() {
            return;
        }
        let Ok(conn) = self.open() else {
            return;
        };
        let theme = if dark_variant { "dark" } else { "light" };
        let _ = conn.execute(
            "INSERT INTO favicons (host, theme, image_data, updated_utc)
             VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(host, theme) DO UPDATE SET
                 image_data = excluded.image_data,
                 updated_utc = excluded.updated_utc;",
            params![host.to_ascii_lowercase(), theme, image_bytes, Utc::now().timestamp()],
        );
    }

    pub fn get_icon(&self, host: &str, dark_variant: bool) -> Option<Vec<u8>> {
        if host.trim().is_empty() {
            return None;
        }
        let conn = self.open().ok()?;
        let pref = if dark_variant { "dark" } else { "light" };
        conn.query_row(
            "SELECT image_data FROM favicons
             WHERE host = ?1 AND theme IN (?2, 'light')
             ORDER BY CASE WHEN theme = ?2 THEN 0 ELSE 1 END
             LIMIT 1;",
            params![host.to_ascii_lowercase(), pref],
            |row| row.get(0),
        )
        .optional()
        .ok()
        .flatten()
    }

    pub fn clear(&self) {
        if let Ok(conn) = self.open() {
            let _ = conn.execute("DELETE FROM favicons;", []);
        }
    }
}
