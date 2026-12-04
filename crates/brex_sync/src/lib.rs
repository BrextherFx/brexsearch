pub use brex_services::sync::FolderSyncService;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn initializes_local_sync_service() {
        let svc = FolderSyncService::new(Some("test-device"));
        assert!(svc.last_error.is_none());
    }
}
