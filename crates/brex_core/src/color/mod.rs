use crate::models::SpaceStrength;

/// Perceptual OKLab color space helpers matching Search's SpaceLookPicker / OKLab blending.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct OkLabColor {
    pub l: f64,
    pub a: f64,
    pub b: f64,
}

pub const OFFICIAL_SPACE_SWATCHES: &[(&str, &str)] = &[
    ("Stone", "#D8DBE2"),
    ("Mint", "#37B288"),
    ("Blue", "#3B82F6"),
    ("Indigo", "#6366F1"),
    ("Amber", "#EAB308"),
    ("Rose", "#EC4899"),
    ("Crimson", "#DC2626"),
    ("Ember", "#EA580C"),
];

impl OkLabColor {
    pub fn parse_hex(hex: &str) -> (u8, u8, u8) {
        let mut clean = hex.trim().trim_start_matches('#').to_string();
        if clean.len() == 3 {
            let chars: Vec<char> = clean.chars().collect();
            clean = format!(
                "{}{}{}{}{}{}",
                chars[0], chars[0], chars[1], chars[1], chars[2], chars[2]
            );
        }
        if clean.len() != 6 {
            return (59, 130, 246);
        }
        let r = u8::from_str_radix(&clean[0..2], 16).ok();
        let g = u8::from_str_radix(&clean[2..4], 16).ok();
        let b = u8::from_str_radix(&clean[4..6], 16).ok();
        match (r, g, b) {
            (Some(r), Some(g), Some(b)) => (r, g, b),
            _ => (59, 130, 246),
        }
    }

    pub fn to_hex(r: u8, g: u8, b: u8) -> String {
        format!("#{r:02X}{g:02X}{b:02X}")
    }

    pub fn from_srgb(r: u8, g: u8, b: u8) -> Self {
        fn to_linear(c: u8) -> f64 {
            let v = c as f64 / 255.0;
            if v <= 0.04045 {
                v / 12.92
            } else {
                ((v + 0.055) / 1.055).powf(2.4)
            }
        }
        let lr = to_linear(r);
        let lg = to_linear(g);
        let lb = to_linear(b);

        let l = (0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb).cbrt();
        let m = (0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb).cbrt();
        let s = (0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb).cbrt();

        Self {
            l: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            a: 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            b: 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
        }
    }

    pub fn to_srgb(&self) -> (u8, u8, u8) {
        let l_ = self.l + 0.3963377774 * self.a + 0.2158037573 * self.b;
        let m_ = self.l - 0.1055613458 * self.a - 0.0638541728 * self.b;
        let s_ = self.l - 0.0894841775 * self.a - 1.2914855480 * self.b;

        let l = l_ * l_ * l_;
        let m = m_ * m_ * m_;
        let s = s_ * s_ * s_;

        let lr = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
        let lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
        let lb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

        fn to_channel(v: f64) -> u8 {
            let clamped = v.clamp(0.0, 1.0);
            let srgb = if clamped <= 0.0031308 {
                12.92 * clamped
            } else {
                1.055 * clamped.powf(1.0 / 2.4) - 0.055
            };
            (srgb * 255.0).round().clamp(0.0, 255.0) as u8
        }

        (to_channel(lr), to_channel(lg), to_channel(lb))
    }

    pub fn lerp_hex(hex_a: &str, hex_b: &str, t: f64) -> (u8, u8, u8) {
        let t = t.clamp(0.0, 1.0);
        let (r1, g1, b1) = Self::parse_hex(hex_a);
        let (r2, g2, b2) = Self::parse_hex(hex_b);
        let lab_a = Self::from_srgb(r1, g1, b1);
        let lab_b = Self::from_srgb(r2, g2, b2);
        let mixed = Self {
            l: lab_a.l + (lab_b.l - lab_a.l) * t,
            a: lab_a.a + (lab_b.a - lab_a.a) * t,
            b: lab_a.b + (lab_b.b - lab_a.b) * t,
        };
        mixed.to_srgb()
    }

    pub fn resolve_adaptive_wash(
        space_hex: &str,
        strength: SpaceStrength,
        dark_theme: bool,
    ) -> (String, String, f64) {
        if dark_theme {
            let c1 = Self::lerp_hex(space_hex, "#131722", 0.72);
            let c2 = Self::lerp_hex(space_hex, "#0B0E17", 0.84);
            let op = match strength {
                SpaceStrength::Subtle => 0.90,
                SpaceStrength::Rich => 0.95,
                SpaceStrength::Vivid => 1.0,
            };
            return (Self::to_hex(c1.0, c1.1, c1.2), Self::to_hex(c2.0, c2.1, c2.2), op);
        }

        let light1 = Self::lerp_hex(space_hex, "#FFFFFF", 0.12);
        let light2 = Self::lerp_hex(space_hex, "#E5E7EB", 0.20);
        let op = match strength {
            SpaceStrength::Subtle => 0.92,
            SpaceStrength::Rich => 0.96,
            SpaceStrength::Vivid => 1.0,
        };
        (
            Self::to_hex(light1.0, light1.1, light1.2),
            Self::to_hex(light2.0, light2.1, light2.2),
            op,
        )
    }

    pub fn resolve_adaptive_wash_level(
        space_hex: &str,
        contrast_level: u8,
        dark_theme: bool,
    ) -> (String, String, f64) {
        let lvl = (contrast_level.min(11) as f64) / 11.0;
        if dark_theme {
            let t1 = 0.90 - lvl * 0.48; // 0.90 subtle dark -> 0.42 rich saturated (up to 11)
            let t2 = 0.95 - lvl * 0.38;
            let c1 = Self::lerp_hex(space_hex, "#111520", t1);
            let c2 = Self::lerp_hex(space_hex, "#0A0D14", t2);
            let op = 0.88 + lvl * 0.12;
            return (Self::to_hex(c1.0, c1.1, c1.2), Self::to_hex(c2.0, c2.1, c2.2), op);
        }
        let t1 = 0.88 - lvl * 0.72; // 0.88 airy -> 0.16 vivid tint at 11
        let t2 = 0.92 - lvl * 0.60;
        let l1 = Self::lerp_hex(space_hex, "#F8FAFC", t1);
        let l2 = Self::lerp_hex(space_hex, "#E2E8F0", t2);
        let op = 0.88 + lvl * 0.11;
        (Self::to_hex(l1.0, l1.1, l1.2), Self::to_hex(l2.0, l2.1, l2.2), op)
    }

    pub fn strength_opacity(strength: SpaceStrength, dark_theme: bool) -> f64 {
        match strength {
            SpaceStrength::Subtle => {
                if dark_theme { 0.14 } else { 0.10 }
            }
            SpaceStrength::Rich => {
                if dark_theme { 0.28 } else { 0.22 }
            }
            SpaceStrength::Vivid => {
                if dark_theme { 0.44 } else { 0.36 }
            }
        }
    }
}
