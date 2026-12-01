use windows::core::HSTRING;
use windows::Security::Credentials::UI::{
    UserConsentVerificationResult, UserConsentVerifier, UserConsentVerifierAvailability,
};

#[derive(Debug, Clone)]
pub struct HelloVerificationResult {
    pub verified: bool,
    pub hardware_available: bool,
    pub status_message: String,
}

pub struct WindowsHelloService;

impl WindowsHelloService {
    pub fn is_available() -> bool {
        UserConsentVerifier::CheckAvailabilityAsync()
            .and_then(|op| op.join())
            .map(|a| a == UserConsentVerifierAvailability::Available)
            .unwrap_or(false)
    }

    pub fn request_verification(reason: &str) -> HelloVerificationResult {
        let avail = match UserConsentVerifier::CheckAvailabilityAsync().and_then(|op| op.join()) {
            Ok(a) => a,
            Err(e) => {
                return HelloVerificationResult {
                    verified: false,
                    hardware_available: false,
                    status_message: format!("Windows Hello check failed: {e}"),
                };
            }
        };

        if avail != UserConsentVerifierAvailability::Available {
            let msg = match avail {
                UserConsentVerifierAvailability::DeviceNotPresent => {
                    "Windows Hello hardware is not present on this device."
                }
                UserConsentVerifierAvailability::NotConfiguredForUser => {
                    "Windows Hello is not configured for the current Windows account."
                }
                UserConsentVerifierAvailability::DisabledByPolicy => {
                    "Windows Hello is disabled by system policy."
                }
                UserConsentVerifierAvailability::DeviceBusy => {
                    "Windows Hello device is currently busy."
                }
                _ => "Windows Hello is unavailable.",
            };
            return HelloVerificationResult {
                verified: false,
                hardware_available: false,
                status_message: msg.to_string(),
            };
        }

        let h_reason = HSTRING::from(reason);
        match UserConsentVerifier::RequestVerificationAsync(&h_reason).and_then(|op| op.join()) {
            Ok(UserConsentVerificationResult::Verified) => HelloVerificationResult {
                verified: true,
                hardware_available: true,
                status_message: "Verified".to_string(),
            },
            Ok(UserConsentVerificationResult::Canceled) => HelloVerificationResult {
                verified: false,
                hardware_available: true,
                status_message: "Verification canceled by user.".to_string(),
            },
            Ok(UserConsentVerificationResult::RetriesExhausted) => HelloVerificationResult {
                verified: false,
                hardware_available: true,
                status_message: "Too many failed attempts.".to_string(),
            },
            Ok(other) => HelloVerificationResult {
                verified: false,
                hardware_available: true,
                status_message: format!("Verification failed: {other:?}"),
            },
            Err(e) => HelloVerificationResult {
                verified: false,
                hardware_available: true,
                status_message: format!("Windows Hello check failed: {e}"),
            },
        }
    }
}
