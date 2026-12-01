(() => {
  window.__search = window.__search || {};

  const STYLE_ID = '__search_dusk_style';

  const isAlreadyDark = () => {
    try {
      const bg = getComputedStyle(document.body || document.documentElement).backgroundColor;
      const m = bg.match(/\d+/g);
      if (!m || m.length < 3) return false;
      const lum = (0.2126 * +m[0] + 0.7152 * +m[1] + 0.0722 * +m[2]) / 255;
      return lum < 0.32 && !(m.length > 3 && +m[3] === 0);
    } catch { return false; }
  };

  window.__search.setDusk = (enabled) => {
    const existing = document.getElementById(STYLE_ID);
    if (!enabled || isAlreadyDark()) {
      existing?.remove();
      document.documentElement.removeAttribute('data-search-dusk');
      return false;
    }

    if (!existing) {
      const st = document.createElement('style');
      st.id = STYLE_ID;
      st.textContent = `
        html[data-search-dusk="1"] {
          filter: invert(0.91) hue-rotate(180deg) contrast(0.96) !important;
          background: #121212 !important;
        }
        html[data-search-dusk="1"] img,
        html[data-search-dusk="1"] video,
        html[data-search-dusk="1"] canvas,
        html[data-search-dusk="1"] picture,
        html[data-search-dusk="1"] svg[role="img"],
        html[data-search-dusk="1"] [style*="background-image"] {
          filter: invert(1) hue-rotate(180deg) !important;
        }
      `;
      (document.head || document.documentElement).appendChild(st);
    }
    document.documentElement.setAttribute('data-search-dusk', '1');
    return true;
  };
})();
