# SQLite Schema, Migrations & Persistence (`crates/brex_data`)

BrexSearch 2.0 stores structured browser state in a WAL-mode SQLite database (`%LOCALAPPDATA%\BrexSearch\brexsearch.db`) via `BrowserDatabase` (`crates/brex_data/src/sqlite/browser_db.rs`), alongside `favicons.db` (`FaviconDbStore`) and DPAPI-encrypted `vault.dat` (`VaultStore`).

## Versioning & Migrations

- **Schema Version Tracking:** `PRAGMA user_version` (`CURRENT_SCHEMA_VERSION = 1`) paired with the `schema_migrations` audit table (`version`, `applied_utc`, `description`).
- **PRAGMA Configuration:** Enables `PRAGMA journal_mode = WAL`, `PRAGMA synchronous = NORMAL`, and `PRAGMA foreign_keys = ON`.
- **Automatic Legacy Migration (`ProfileDataManager::auto_migrate_legacy_json_if_needed`):**
  1. When `brexsearch.db` has zero profiles and legacy JSON files (`profiles.json` or `settings.json`) exist in `%LOCALAPPDATA%\BrexSearch`, BrexSearch copies legacy root JSONs into `legacy_json_backup/`.
  2. Imports settings, profiles, keyboard shortcuts, search sites, keywords, installed extensions, contact card, and every profile's `Profiles/<uuid>/*.json` snapshot transactionally into `brexsearch.db`.
  3. All subsequent reads/writes use ACID SQLite transactions (`save_profile_snapshot`, `save_profiles`, `save_settings`, etc.), while maintaining JSON mirrors for folder-sync portability.

## Relational Tables (Schema v1)

| Table | Primary Key / Foreign Keys | Purpose |
| --- | --- | --- |
| `schema_migrations` | `version` | Tracks applied database schema versions. |
| `profiles` | `id` | Browser profile records & sort order. |
| `spaces` | `id`, `profile_id -> profiles(id) ON DELETE CASCADE` | Space names, swatch hex, OKLab contrast level (`0–11`), sign-in isolation flag. |
| `tab_groups` | `id`, `profile_id` | Nested tab groups (`parent_id`, `space_id`, colour, collapse state). |
| `tab_splits` | `id`, `profile_id` | Multi-pane split axes, sizes, and focused tab IDs. |
| `pin_folders` | `id`, `profile_id` | Pinned folders and Live RSS feed URLs + cached items. |
| `tabs` | `id`, `profile_id` | Non-private open/pinned/sleeping tabs, split & group assignments, scroll/reading progress. |
| `bookmarks` | `id`, `profile_id` | Normalized bookmark folder/link rows with `parent_id` and `sort_order`. |
| `history` | `(profile_id, url)` + `idx_history_visited` | Browsing history titles, visit counts, timestamps, and extracted text. |
| `downloads` | `id`, `profile_id` | Download items, byte counts, states, and captured screenshots (`is_screenshot`). |
| `archived_tabs` | `id`, `profile_id` | Auto-archived closed tabs (retained 30 days). |
| `veil_rules` | `id`, `profile_id` | Per-host Site Veil hidden element selectors. |
| `site_styles` | `(profile_id, host)` | Custom per-site CSS injections and toggle state. |
| `site_permissions` | `(profile_id, origin)` | Camera, microphone, geolocation, notification, and popup decisions. |
| `search_sites` | `host` | Built-in and user tab-to-search engines & aliases. |
| `keywords` | `id` | Custom omnibox `!keyword` / shortcut search templates. |
| `settings_kv` | `key` | `app_settings`, `shortcut_overrides`, and `contact_card` JSON records. |
| `extensions_meta` | `id` | Installed unpacked / store MV3 extension metadata. |
| `profile_extras` | `profile_id` | Window rects, Better Meetings, Split Presets, Decks Studio decks, and bookmark tree. |
| `sync_metadata` | `key` | Per-profile sync revision timestamps. |

## Backup & Restore

`BrowserDatabase::backup_to(dest)` flushes the WAL via `PRAGMA wal_checkpoint(TRUNCATE)` before writing an atomic snapshot copy; `BrowserDatabase::restore_from(src)` replaces the database file and re-verifies migrations cleanly.
