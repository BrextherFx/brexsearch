use std::path::PathBuf;

use brex_browser::compute_storage_key;
use brex_core::models::{Profile, Space};
use brex_data::stores::ProfileDataManager;
use uuid::Uuid;

/// Coordinates browser profile metadata, isolated on-disk storage keys, and space bindings.
pub struct ProfileCoordinator {
    pub data: ProfileDataManager,
}

impl ProfileCoordinator {
    pub fn new(custom_root: Option<PathBuf>) -> Self {
        Self {
            data: ProfileDataManager::new(custom_root),
        }
    }

    pub fn cef_storage_key_for_tab(&self, profile: &Profile, space: &Space, is_private: bool) -> String {
        compute_storage_key(profile.id, space.id, space.shares_sign_ins, is_private)
    }

    pub fn create_profile(&self, profiles: &mut Vec<Profile>, name: &str) -> Profile {
        let clean = if name.trim().is_empty() {
            format!("Profile {}", profiles.len() + 1)
        } else {
            name.trim().to_string()
        };
        let profile = Profile {
            id: Uuid::new_v4(),
            name: clean,
            home_bookmark_folder: None,
        };
        profiles.push(profile.clone());
        self.data.save_profiles(profiles);
        profile
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn creates_isolated_storage_keys_per_profile_and_private_mode() {
        let root = std::env::temp_dir().join(format!("brex_prof_{}", Uuid::new_v4()));
        let coord = ProfileCoordinator::new(Some(root.clone()));
        let p1 = Profile::default();
        let mut profiles = vec![p1.clone()];
        let p2 = coord.create_profile(&mut profiles, "Work Profile");

        let s1 = Space::new(p1.id, "Personal");
        let s2 = Space::new(p2.id, "Work");

        let k1 = coord.cef_storage_key_for_tab(&p1, &s1, false);
        let k2 = coord.cef_storage_key_for_tab(&p2, &s2, false);
        let k1_priv = coord.cef_storage_key_for_tab(&p1, &s1, true);

        assert_ne!(k1, k2);
        assert_ne!(k1, k1_priv);
        assert_eq!(profiles.len(), 2);
        let _ = std::fs::remove_dir_all(&root);
    }
}
