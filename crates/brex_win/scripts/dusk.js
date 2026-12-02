(() => {
  window.__search = window.__search || {};

  const STYLE_ID = '__search_dusk_style';

  const parseRgbLum = (colorStr) => {
    if (!colorStr) return null;
    const m = colorStr.match(/[\d.]+/g);
    if (!m || m.length < 3) return null;
    const alpha = m.length > 3 ? parseFloat(m[3]) : 1;
    if (Number.isNaN(alpha) || alpha < 0.25) return null;
    return (0.2126 * parseFloat(m[0]) + 0.7152 * parseFloat(m[1]) + 0.0722 * parseFloat(m[2])) / 255;
  };

  const isAlreadyDark = () => {
    try {
      for (const el of [document.body, document.documentElement]) {
        if (!el) continue;
        const cs = getComputedStyle(el);
        const lum = parseRgbLum(cs.backgroundColor);
        if (lum !== null) {
          return lum < 0.34;
        }
      }
      // If background is transparent/painted via pseudo-layer, check text color luminance
      const rootEl = document.body || document.documentElement;
      if (rootEl) {
        const textLum = parseRgbLum(getComputedStyle(rootEl).color);
        if (textLum !== null && textLum > 0.74) return true;
      }
      return false;
    } catch { return false; }
  };

  window.__search.setDusk = (enabled) => {
    const existing = document.getElementById(STYLE_ID);
    const wasActive = document.documentElement.getAttribute('data-search-dusk') === '1';
    if (!enabled) {
      existing?.remove();
      document.documentElement.removeAttribute('data-search-dusk');
      return false;
    }

    // Remove temporary filter attribute before sampling original site colors cleanly
    if (wasActive) {
      document.documentElement.removeAttribute('data-search-dusk');
    }
    if (isAlreadyDark()) {
      existing?.remove();
      return false;
    }

    if (!existing) {
      const st = document.createElement('style');
      st.id = STYLE_ID;
      st.textContent = `
        html[data-search-dusk="1"] {
          filter: invert(0.91) hue-rotate(180deg) contrast(0.96) !important;
          background-color: #ffffff !important;
          color-scheme: dark !important;
          min-height: 100%;
        }
        html[data-search-dusk="1"] img,
        html[data-search-dusk="1"] video,
        html[data-search-dusk="1"] canvas,
        html[data-search-dusk="1"] picture,
        html[data-search-dusk="1"] iframe[src*="youtube"],
        html[data-search-dusk="1"] iframe[src*="youtu.be"],
        html[data-search-dusk="1"] iframe[src*="vimeo"],
        html[data-search-dusk="1"] iframe[src*="player"],
        html[data-search-dusk="1"] svg[role="img"],
        html[data-search-dusk="1"] [style*="background-image"] {
          filter: invert(1) hue-rotate(180deg) !important;
        }
        html[data-search-dusk="1"] [style*="background-image"] img,
        html[data-search-dusk="1"] [style*="background-image"] video,
        html[data-search-dusk="1"] picture img {
          filter: none !important;
        }
      `;
      (document.head || document.documentElement).appendChild(st);
    }
    document.documentElement.setAttribute('data-search-dusk', '1');
    return true;
  };
})();
