use std::path::{Path, PathBuf};

/// Sanitizes an incoming HTTP filename against path traversal and Windows reserved characters.
pub fn sanitize_download_filename(raw: &str) -> String {
    let base = raw
        .trim()
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or("download.bin");
    let cleaned: String = base
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' | '\0'..='\x1f' => '_',
            _ => c,
        })
        .collect();
    let trimmed = cleaned.trim_matches([' ', '.']).to_string();
    if trimmed.is_empty() {
        "download.bin".to_string()
    } else {
        trimmed
    }
}

/// Computes a collision-free destination path inside `folder` (`file.txt`, `file (1).txt`, ...).
pub fn unique_destination_path(folder: &Path, suggested_name: &str) -> PathBuf {
    let clean = sanitize_download_filename(suggested_name);
    let candidate = folder.join(&clean);
    if !candidate.exists() {
        return candidate;
    }

    let p = Path::new(&clean);
    let stem = p.file_stem().and_then(|s| s.to_str()).unwrap_or("download");
    let ext = p.extension().and_then(|e| e.to_str());

    for n in 1u32..=9999 {
        let next_name = match ext {
            Some(e) if !e.is_empty() => format!("{stem} ({n}).{e}"),
            _ => format!("{stem} ({n})"),
        };
        let next_path = folder.join(next_name);
        if !next_path.exists() {
            return next_path;
        }
    }
    folder.join(format!("{}-{}", uuid::Uuid::new_v4().simple(), clean))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitizes_traversal_and_reserved_windows_chars() {
        assert_eq!(sanitize_download_filename("../../evil?.exe"), "evil_.exe");
        assert_eq!(sanitize_download_filename("a:b*c|d.pdf"), "a_b_c_d.pdf");
        assert_eq!(sanitize_download_filename("   ...  "), "download.bin");
    }

    #[test]
    fn generates_unique_path_when_target_exists() {
        let dir = std::env::temp_dir().join(format!("brex_dl_{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("report.pdf"), b"x").unwrap();

        let next = unique_destination_path(&dir, "report.pdf");
        assert_eq!(next.file_name().unwrap().to_str().unwrap(), "report (1).pdf");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
