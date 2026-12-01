use std::ptr::null_mut;
use anyhow::anyhow;
use brex_core::security::SecretProtector;
use windows::Win32::Foundation::{LocalFree, HLOCAL};
use windows::Win32::Security::Cryptography::{CryptProtectData, CryptUnprotectData, CRYPT_INTEGER_BLOB};

const APP_ENTROPY: &[u8] = b"OfficeCommun.BrexSearch.Vault.v1";

pub struct DpapiSecretProtector;

impl DpapiSecretProtector {
    pub fn protect_bytes(plain: &[u8]) -> anyhow::Result<Vec<u8>> {
        let mut input = CRYPT_INTEGER_BLOB {
            cbData: plain.len() as u32,
            pbData: plain.as_ptr() as *mut u8,
        };
        let entropy = CRYPT_INTEGER_BLOB {
            cbData: APP_ENTROPY.len() as u32,
            pbData: APP_ENTROPY.as_ptr() as *mut u8,
        };
        let mut output = CRYPT_INTEGER_BLOB::default();
        unsafe {
            CryptProtectData(
                &mut input,
                None,
                Some(&entropy),
                None,
                None,
                0,
                &mut output,
            )
            .map_err(|e| anyhow!("CryptProtectData failed: {e}"))?;
            let slice = std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
            let _ = LocalFree(Some(HLOCAL(output.pbData as *mut _)));
            Ok(slice)
        }
    }

    pub fn unprotect_bytes(cipher: &[u8]) -> anyhow::Result<Vec<u8>> {
        let mut input = CRYPT_INTEGER_BLOB {
            cbData: cipher.len() as u32,
            pbData: cipher.as_ptr() as *mut u8,
        };
        let entropy = CRYPT_INTEGER_BLOB {
            cbData: APP_ENTROPY.len() as u32,
            pbData: APP_ENTROPY.as_ptr() as *mut u8,
        };
        let mut output = CRYPT_INTEGER_BLOB::default();
        unsafe {
            CryptUnprotectData(
                &mut input,
                Some(null_mut()),
                Some(&entropy),
                None,
                None,
                0,
                &mut output,
            )
            .map_err(|e| anyhow!("CryptUnprotectData failed: {e}"))?;
            let slice = std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
            let _ = LocalFree(Some(HLOCAL(output.pbData as *mut _)));
            Ok(slice)
        }
    }

    /// Used by Chromium importer (no additional app entropy — raw user DPAPI master key).
    pub fn unprotect_raw(cipher: &[u8]) -> anyhow::Result<Vec<u8>> {
        let mut input = CRYPT_INTEGER_BLOB {
            cbData: cipher.len() as u32,
            pbData: cipher.as_ptr() as *mut u8,
        };
        let mut output = CRYPT_INTEGER_BLOB::default();
        unsafe {
            CryptUnprotectData(
                &mut input,
                Some(null_mut()),
                None,
                None,
                None,
                0,
                &mut output,
            )
            .map_err(|e| anyhow!("CryptUnprotectData raw failed: {e}"))?;
            let slice = std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
            let _ = LocalFree(Some(HLOCAL(output.pbData as *mut _)));
            Ok(slice)
        }
    }
}

impl SecretProtector for DpapiSecretProtector {
    fn protect(&self, plain: &[u8]) -> anyhow::Result<Vec<u8>> {
        Self::protect_bytes(plain)
    }
    fn unprotect(&self, cipher: &[u8]) -> anyhow::Result<Vec<u8>> {
        Self::unprotect_bytes(cipher)
    }
}

pub struct ChromiumDpapiUnprotector;

impl SecretProtector for ChromiumDpapiUnprotector {
    fn protect(&self, plain: &[u8]) -> anyhow::Result<Vec<u8>> {
        DpapiSecretProtector::protect_bytes(plain)
    }
    fn unprotect(&self, cipher: &[u8]) -> anyhow::Result<Vec<u8>> {
        DpapiSecretProtector::unprotect_raw(cipher)
    }
}
