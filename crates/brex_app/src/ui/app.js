(() => {
  "use strict";

  const post = (msg) => {
    try {
      window.chrome?.webview?.postMessage(JSON.stringify(msg));
    } catch (_) {}
  };

  const params = new URLSearchParams(location.search);
  const IS_LAUNCHER = params.get("mode") === "launcher";

  const state = {
    s: null,
    modal: IS_LAUNCHER ? "omnibox" : null,
    omniboxQuery: "",
    omniboxResults: [],
    omniboxIndex: 0,
    omniboxNavigated: false,
    omniboxReqId: 0,
    omniboxTargetTabId: null,
    omniboxNewTab: false,
    welcomeStep: 0,
    switcherQuery: "",
    switcherIndex: 0,
    settingsCat: "general",
    historyQuery: "",
    downloadsFilter: "all",
    editingTabId: null,
    selectedImportBrowser: null,
    selectedImportProfile: null,
    importPasswords: false,
    findCount: 0,
    findIndex: 0,
    peekUrl: null,
    consentOpen: false,
    spacePickerId: null,
    promptConfig: null,
    contextMenuOpen: false,
    linkRulesDraft: null,
    menuAnchor: null,
    downloadAnchor: false,
    devCssDraft: null,
    newRssModal: false,
    lastModalClosedMs: 0,
    renderedInternalKey: "",
    aiConfigOpen: false,
    deckEditing: false,
    deckPresenting: false,
    dialDragging: false,
    justDraggedDial: false,
  };

  const KIND_LABELS = {
    openTab: "Open Tab",
    pinnedTab: "Pinned",
    siteSearch: "Site Search",
    command: "Command",
    bookmark: "Bookmark",
    visited: "History",
    suggested: "Suggestion",
    search: "Web Search",
  };

  const ENGINE_LABELS = {
    google: "Google",
    duckDuckGo: "DuckDuckGo",
    bing: "Bing",
    ecosia: "Ecosia",
    startpage: "Startpage",
    kagi: "Kagi",
    brave: "Brave",
    qwant: "Qwant",
    custom: "Custom",
  };

  const esc = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const hostOf = (url) => {
    try {
      if (!url || url.startsWith("search://")) return "";
      return new URL(url).hostname;
    } catch (_) {
      return "";
    }
  };

  const faviconUrl = (url) => {
    const h = hostOf(url);
    return h ? `https://brex.internal/favicon?host=${encodeURIComponent(h)}` : "";
  };

  // Crisp 1.65px geometric vector icons (Segoe Fluent style, ZERO emojis)
  const SVG_PATHS = {
    back: '<polyline points="15 18 9 12 15 6"/>',
    forward: '<polyline points="9 18 15 12 9 6"/>',
    reload: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/>',
    fold: '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    globe: '<circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-3z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    dusk: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor" stroke="none"/>',
    private: '<circle cx="7" cy="15" r="3.5"/><circle cx="17" cy="15" r="3.5"/><path d="M10.5 15h3M3.5 14L5.5 7h3M20.5 14L18.5 7h-3"/>',
    downloads: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    ai: '<path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/>',
    split: '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="12" y1="4" x2="12" y2="20"/>',
    panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="15" y1="4" x2="15" y2="20"/>',
    bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    rss: '<path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1.5" fill="currentColor"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
    muted: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>',
    palette: '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6z"/>',
    more: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
    min: '<line x1="5" y1="12" x2="19" y2="12"/>',
    max: '<rect x="5" y="5" width="14" height="14" rx="1.5"/>',
    restore: '<rect x="5" y="8" width="11" height="11" rx="1.5"/><path d="M8 8V6.5A1.5 1.5 0 0 1 9.5 5H17.5A1.5 1.5 0 0 1 19 6.5v8A1.5 1.5 0 0 1 17.5 16H16"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/>',
    warn: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    pin: '<path d="M12 17v5"/><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3z"/>',
    key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M11 12l9-9"/><path d="M17 6l3 3"/>',
    puzzle: '<path d="M19 10h-1V6a2 2 0 0 0-2-2h-4V3a2 2 0 1 0-4 0v1H4a2 2 0 0 0-2 2v4h1a2 2 0 1 1 0 4H2v4a2 2 0 0 0 2 2h4v-1a2 2 0 1 1 4 0v1h4a2 2 0 0 0 2-2v-4h1a2 2 0 1 0 0-4z"/>',
    history: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>',
    archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/><line x1="10" y1="12" x2="14" y2="12"/>',
    chevRight: '<polyline points="9 18 15 12 9 6"/>',
    chevDown: '<polyline points="6 9 12 15 18 9"/>',
    pip: '<rect x="2" y="4" width="20" height="15" rx="2"/><rect x="11" y="10" width="9" height="7" rx="1.5" fill="currentColor" opacity="0.25"/>',
    reader: '<path d="M4 6h16M4 10h16M4 14h10M4 18h12"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    keyboard: '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="6" y1="10" x2="6.01" y2="10"/><line x1="10" y1="10" x2="10.01" y2="10"/><line x1="14" y1="10" x2="14.01" y2="10"/><line x1="18" y1="10" x2="18.01" y2="10"/><line x1="7" y1="14" x2="17" y2="14"/>',
    eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    arrowUp: '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
    importIcon: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    mediaRewind: '<polygon points="11 18 3 12 11 6 11 18" fill="currentColor" stroke="none"/><polygon points="21 18 13 12 21 6 21 18" fill="currentColor" stroke="none"/>',
    mediaPlay: '<polygon points="7 4 20 12 7 20 7 4" fill="currentColor" stroke="none"/>',
    mediaPause: '<rect x="6" y="4" width="4.2" height="16" rx="1.4" fill="currentColor" stroke="none"/><rect x="13.8" y="4" width="4.2" height="16" rx="1.4" fill="currentColor" stroke="none"/>',
    mediaForward: '<polygon points="13 18 21 12 13 6 13 18" fill="currentColor" stroke="none"/><polygon points="3 18 11 12 3 6 3 18" fill="currentColor" stroke="none"/>',
    mediaVolOn: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    mediaVolOff: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>',
  };

  const LOGOMARK_SVG = `<svg viewBox="0 0 608 276" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M137.66 0H469.443C545.471 0.00013198 607.103 61.6325 607.104 137.66C607.104 213.688 545.471 275.321 469.443 275.321H137.66C61.6323 275.321 0 213.688 0 137.66C0.00016085 61.6325 61.6325 0.000140192 137.66 0ZM78 52V224H162C200 224 226 205 226 175C226 154 212 138 191 132C208 126 220 112 220 94C220 67 196 52 158 52H78ZM103 75H154C179 75 193 84 193 99C193 114 179 124 154 124H103V75ZM103 146H158C184 146 199 156 199 174C199 191 184 201 158 201H103V146Z"/></svg>`;

  // AtRest URL formatter (SearchOfficial/Sources/Search/AtRest.swift)
  function formatAtRestHtml(url) {
    try {
      if (!url) return "";
      if (url.startsWith("search://")) {
        return `<span class="at-rest-domain">${esc(url.replace("search://", ""))}</span>`;
      }
      const u = new URL(url);
      if (u.protocol === "file:") {
        const name = decodeURIComponent(u.pathname.split("/").pop() || "File");
        return `<span class="at-rest-domain">${esc(name)}</span>`;
      }
      let host = u.hostname.toLowerCase();
      if (host.startsWith("www.") && host.split(".").length > 2) host = host.slice(4);
      const parts = host.split(".");
      let lead = "";
      let domain = host;
      if (parts.length > 2 && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
        const twoPart = ["co", "com", "org", "net", "edu", "gov"].includes(parts[parts.length - 2]) && parts[parts.length - 1].length === 2;
        const keep = twoPart && parts.length > 3 ? 3 : 2;
        if (parts.length > keep) {
          lead = parts.slice(0, parts.length - keep).join(".") + ".";
          domain = parts.slice(parts.length - keep).join(".");
        }
      }
      const port = u.port ? `<span class="at-rest-lead">:${esc(u.port)}</span>` : "";
      const isLocal = host === "localhost" || host.endsWith(".localhost") || host === "::1" || host.startsWith("127.");
      const isHttp = u.protocol === "http:" && !isLocal;
      return `${isHttp ? `<span class="at-rest-warn">Not secure — </span>` : ""}${lead ? `<span class="at-rest-lead">${esc(lead)}</span>` : ""}<span class="at-rest-domain">${esc(domain)}</span>${port}`;
    } catch (_) {
      return `<span class="at-rest-domain">${esc(url)}</span>`;
    }
  }

  function icon(name, cls = "") {
    const p = SVG_PATHS[name] || SVG_PATHS.globe;
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  }

  function tabGlyphHtml(tab) {
    const u = tab.url || "";
    if (tab.internalPage && tab.internalPage !== "none") {
      const map = {
        settings: "settings",
        history: "history",
        downloads: "downloads",
        bookmarks: "bookmark",
        passwords: "key",
        archive: "archive",
        importing: "importIcon",
        releaseNotes: "ai",
      };
      return `<span class="addr-icon">${icon(map[tab.internalPage] || "globe")}</span>`;
    }
    if (!u) return `<span class="addr-icon">${icon("search")}</span>`;
    if (state.s?.settings?.tabGlyph === "letters") {
      const h = (hostOf(u) || tab.title || "S").replace(/^www\./, "");
      const ch = esc((h[0] || "S").toUpperCase());
      return `<span style="width:17px;height:17px;border-radius:4px;background:var(--accent-bg);color:var(--accent);display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;flex-shrink:0">${ch}</span>`;
    }
    return renderFaviconImg(u, tab.title || "", 15);
  }

  function renderFaviconImg(url, fallbackTitle = "", size = 15) {
    const f = faviconUrl(url);
    const h = (hostOf(url) || fallbackTitle || "S").replace(/^www\./, "");
    const ch = esc((h[0] || "S").toUpperCase());
    const s2 = h ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(h)}&sz=64` : "";
    const badge = `<span class="fav-fallback" style="width:${size}px;height:${size}px;border-radius:4px;background:var(--accent-bg);color:var(--accent);display:none;align-items:center;justify-content:center;font-size:${Math.max(9, size - 5)}px;font-weight:700;flex-shrink:0">${ch}</span>`;
    if (!f) {
      return badge.replace("display:none", "display:inline-flex");
    }
    const onErr = `if(!this.dataset.usedS2&&this.dataset.s2){this.dataset.usedS2='1';this.src=this.dataset.s2;}else{this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';}`;
    return `<img class="tab-fav" style="width:${size}px;height:${size}px" src="${esc(f)}" data-s2="${esc(s2)}" alt="" onerror="${onErr}"/>${badge}`;
  }

  function arcProgressBarHtml(completedBytes, totalBytes, dlState) {
    const done = dlState === "completed";
    const active = dlState === "downloading" || dlState === "resuming";
    if (!done && !active) return "";
    const pct = done
      ? 100
      : totalBytes > 0
      ? Math.max(4, Math.min(100, Math.round((completedBytes / totalBytes) * 100)))
      : 0;
    const ind = active && (!totalBytes || totalBytes === 0) ? "indeterminate" : "";
    const style = done ? "width:100%;background:var(--success)" : `width:${pct}%`;
    return `<div class="arc-progress-track"><div class="arc-progress-fill ${ind}" style="${style}"></div></div>`;
  }

  // Listen to messages from Rust WebViewHost
  window.chrome?.webview?.addEventListener("message", (ev) => {
    const msg = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
    if (!msg) return;
    if (msg.type === "hover_link") {
      if (state.s) {
        state.s.hoveredLink = msg.href || "";
      }
      return;
    }
    if (msg.type === "omnibox_results") {
      if (msg.requestId === state.omniboxReqId) {
        state.omniboxResults = msg.results || [];
        state.omniboxIndex = 0;
        const layer = document.getElementById("overlay-layer");
        if (state.modal === "omnibox" && state.s && layer?.querySelector("#omni-card")) {
          renderOmniboxList(state.s, layer);
        } else {
          renderOverlay();
        }
      }
      return;
    }
    if (msg.type === "find_results") {
      state.findCount = msg.count || 0;
      state.findIndex = msg.activeIndex || 0;
      renderFindBar();
      return;
    }
    if (msg.type === "ui_action") {
      if (msg.action === "open_omnibox") openOmnibox("", { newTab: Boolean(msg.newTab) });
      else if (msg.action === "open_split_search") openOmnibox("", { targetTabId: msg.tabId });
      else if (msg.action === "open_switcher") openModal("switcher");
      else if (msg.action === "close_modals") closeAllModals();
      return;
    }
    // Full state snapshot sync
    state.s = msg;
    if (!IS_LAUNCHER && msg.consentQueue?.length && state.modal !== "consent") {
      state.modal = "consent";
    }
    if (!IS_LAUNCHER && msg.peekUrl && state.modal !== "peek") {
      state.modal = "peek";
    }
    if (!msg.peekUrl && state.modal === "peek") {
      state.modal = null;
    }
    renderAll();
  });

  function renderAll() {
    const s = state.s;
    if (!s) return;

    if (IS_LAUNCHER) {
      document.getElementById("app-shell").classList.add("hidden");
      renderOverlay();
      return;
    }

    const sets = s.settings;
    const isDark =
      sets.look === "dark" ||
      (sets.look === "system" && window.matchMedia?.("(prefers-color-scheme: dark)")?.matches !== false);
    document.documentElement.dataset.look = isDark ? "dark" : "light";
    document.documentElement.classList.toggle("reduce-motion", Boolean(sets.reduceAnimations));

    // OKLab Wash & Glass
    const wash = s.resolvedWash || { startHex: "#151b26", endHex: "#0d1118", opacity: 0.94 };
    const rootStyle = document.documentElement.style;
    const clearAmt = Math.max(0, Math.min(1, Number(sets.glassClear ?? 0.35)));
    const effWashOp = sets.glassEnabled ? Math.max(0.22, Number(wash.opacity) * (1 - clearAmt * 0.62)) : 1.0;
    rootStyle.setProperty("--wash-a", wash.startHex);
    rootStyle.setProperty("--wash-b", wash.endHex);
    rootStyle.setProperty("--wash-op", String(effWashOp));
    document.documentElement.dataset.glassStyle = sets.glassEnabled ? (sets.glassStyle || "frosted") : "off";
    rootStyle.setProperty("--sidebar-w", `${Math.max(176, Math.min(440, sets.sidebarWidth || 232))}px`);
    rootStyle.setProperty("--sidepanel-w", `${Math.max(260, Math.min(520, sets.sidePanelWidth || 340))}px`);
    document.getElementById("glass-grain").style.opacity = sets.glassEnabled ? String(sets.glassGrain ?? 0.06) : "0";

    const shell = document.getElementById("app-shell");
    const layoutClass = `layout-${sets.tabsLayout === "right" ? "right" : sets.tabsLayout === "top" ? "top" : sets.tabsLayout === "icons" ? "icons" : "left"}`;
    shell.className = [
      layoutClass,
      sets.liquidGlassTab ? "liquid-glass-tabs" : "",
      sets.highContrastTabText ? "high-contrast-tabs" : "",
      sets.tabsGiveOnPress ? "tabs-give" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const cardMode = sets.pageAsCard && (!s.isFullscreen || sets.keepCardInFullScreen);
    document.querySelector(".workspace-col")?.classList.toggle("edge-to-edge", !cardMode);

    const sidebar = document.getElementById("sidebar");
    const folded = s.sidebarFolded && !s.sidebarRevealed;
    sidebar.classList.toggle("folded", folded);
    sidebar.classList.toggle("slide-column", Boolean(sets.slideColumn));
    sidebar.classList.toggle("glass-footer-home-mode", Boolean(sets.sidebarFooterHomeBookmarks));
    document.getElementById("edge-reveal-zone").classList.toggle("hidden", !folded);

    renderSidebar(s);
    renderTopbar(s);
    renderBookmarksBar(s);
    renderStageContent(s);
    renderSidePanel(s);
    renderFindBar();
    renderToastAndBubble(s);
    renderOverlay();

    if (!sets.welcomed && !state.modal) {
      state.modal = "welcome";
      renderOverlay();
    }

    scheduleGeometrySync();
  }

  const isLiveTabLoading = (t) =>
    Boolean(t?.isLoading && t?.url && !t.url.startsWith("search://") && (!t.internalPage || t.internalPage === "none"));

  function renderSidebar(s) {
    const sets = s.settings;
    const activeTab = s.tabs.find((t) => t.id === s.activeTabId);

    const sbLoad = document.getElementById("sidebar-loading-track");
    if (sbLoad) {
      sbLoad.classList.toggle("hidden", !isLiveTabLoading(activeTab));
    }

    // Top Profile / Space Switcher Pill + Link Rules + Menu
    const spBar = document.getElementById("sidebar-space-bar");
    if (spBar) {
      const curSp = (s.spaces || []).find((x) => x.id === s.activeSpaceId) || s.spaces?.[0];
      spBar.innerHTML = `
        <button type="button" class="sb-space-pill no-drag" id="sb-space-btn" title="Switch or Customize Profile/Space">
          <span class="space-dot" style="background:${esc(curSp?.colourHex || "#3B82F6")};width:10px;height:10px;border-width:1px"></span>
          <span class="sb-space-name">${esc(curSp?.name || "Personal")}</span>
          <span class="sb-space-chev">${icon("chevDown")}</span>
        </button>
        <div class="sb-space-actions no-drag">
          <button type="button" class="sb-space-rules-btn" id="sb-link-rules-btn" title="Link Rules (Air Traffic Control)">${icon("link")}</button>
          <button type="button" class="sb-space-rules-btn" id="btn-main-menu" title="Menu">${icon("more")}</button>
        </div>
      `;
      spBar.querySelector("#sb-space-btn").onclick = () => {
        state.spacePickerId = s.activeSpaceId;
        openModal("spacepicker");
      };
      spBar.querySelector("#sb-link-rules-btn").onclick = () => openModal("linkrules");
      spBar.querySelector("#btn-main-menu").onclick = (e) => {
        e.stopPropagation();
        openModal("mainmenu");
      };
    }

    // Pinned Favorite Tiles Grid + Wide Pinned Rows
    const spaceTabs = s.tabs.filter((t) => t.spaceId === s.activeSpaceId);
    const pins = spaceTabs.filter((t) => t.isPinned && !t.pinFolderId);
    const favSquares = pins.filter((t) => !t.isPinRow);
    const pinRows = pins.filter((t) => t.isPinRow);
    const pinsEl = document.getElementById("pins-section");
    let pinsHtml = "";
    if (favSquares.length > 0) {
      pinsHtml += `<div class="pin-grid" id="pins-fav-zone">${favSquares
        .map(
          (t) => `
        <button class="pin-square ${t.id === s.activeTabId ? "active" : ""}" data-tab="${t.id}" data-section="fav" title="${esc(t.customName || t.title || t.url)}">
          ${tabGlyphHtml(t)}
          ${sets.showPinUnreadCounts && t.unreadCount > 0 ? `<span class="pin-unread-dot"></span>` : ""}
        </button>`
        )
        .join("")}${
        favSquares.length < 12
          ? `<button type="button" class="pin-add-tile" id="btn-add-fav-tile" title="Add Favorite Box">${icon("plus")}</button>`
          : ""
      }</div>`;
    } else {
      pinsHtml += `<div id="pins-fav-zone"><button type="button" class="empty-fav-zone" id="btn-add-fav-tile" title="Add Favorite Box or drag any tab here">${icon("plus")}<span>Add Favorite</span></button></div>`;
    }
    if (pinRows.length > 0) {
      pinsHtml += `<div class="pin-row-list" id="pins-row-zone">${pinRows
        .map(
          (t) => `
        <button class="pin-row-card ${t.id === s.activeTabId ? "active" : ""}" data-tab="${t.id}" data-section="pin" title="${esc(t.customName || t.title || t.url)}">
          ${tabGlyphHtml(t)}
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left">${esc(t.customName || t.title || "Pinned Tab")}</span>
          ${sets.showPinUnreadCounts && t.unreadCount > 0 ? `<span class="pin-unread-dot" style="position:static"></span>` : ""}
        </button>`
        )
        .join("")}</div>`;
    }
    pinsEl.innerHTML = pinsHtml;
    pinsEl.querySelector("#btn-add-fav-tile")?.addEventListener("click", () => {
      const defUrl = activeTab?.url && !activeTab.url.startsWith("search://") ? activeTab.url : "";
      const defTitle = defUrl ? (activeTab.customName || activeTab.title || "") : "";
      openPromptModal({
        title: "Add Favorite Box",
        submitLabel: "Add Favorite",
        fields: [
          { id: "url", label: "Website URL", value: defUrl, placeholder: "https://mail.google.com" },
          { id: "title", label: "Title (optional)", value: defTitle, placeholder: "Gmail" },
        ],
        onSubmit: ({ url, title }) => {
          if (url) post({ type: "add_favorite_tile", url, title });
        },
      });
    });

    // Pin Folders & Live RSS Feeds
    const pfEl = document.getElementById("pin-folders-section");
    const folders = (s.pinFolders || []).filter((f) => f.spaceId === s.activeSpaceId);
    pfEl.innerHTML = folders
      .map((f) => {
        const children = spaceTabs.filter((t) => t.pinFolderId === f.id);
        const feedItems = f.items || [];
        return `
        <div class="pin-folder-block">
          <div class="folder-hdr" data-folder="${f.id}">
            <span class="addr-icon">${icon(f.feedUrl ? "rss" : f.collapsed ? "chevRight" : "chevDown")}</span>
            <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.name)}</span>
            ${f.feedUrl ? `<span class="folder-badge">${feedItems.length}</span>` : ""}
          </div>
          ${
            f.collapsed
              ? ""
              : `<div style="padding-left:10px">
              ${children.map((t, i) => renderTabRowHtml(t, i, sets)).join("")}
              ${feedItems
                .slice(0, 12)
                .map(
                  (it) => `<div class="tab-row" data-open-url="${esc(it.link)}" title="${esc(it.title)}">
                    <span class="addr-icon">${icon("link")}</span>
                    <span class="tab-title">${esc(it.title)}</span>
                  </div>`
                )
                .join("")}
            </div>`
          }
        </div>`;
      })
      .join("");

    // Recursive Nestable Tab Groups & Ungrouped Tabs
    const normalTabs = spaceTabs.filter((t) => !t.isPinned);
    const spaceGroups = (s.tabGroups || []).filter(
      (g) => !g.spaceId || g.spaceId === s.activeSpaceId || normalTabs.some((t) => t.groupId === g.id)
    );
    const hasContentMap = new Map();
    const checkGroupVisible = (gid, depth = 0) => {
      if (depth > 16) return false;
      if (hasContentMap.has(gid)) return hasContentMap.get(gid);
      const ok =
        normalTabs.some((t) => t.groupId === gid) ||
        spaceGroups.some((cg) => cg.parentId === gid && checkGroupVisible(cg.id, depth + 1));
      hasContentMap.set(gid, ok);
      return ok;
    };
    const renderGroupTree = (grp, depth = 0) => {
      if (depth > 12) return "";
      const gtabs = normalTabs.filter((t) => t.groupId === grp.id);
      const childGrps = spaceGroups.filter((cg) => cg.parentId === grp.id && checkGroupVisible(cg.id, depth + 1));
      return `
      <div class="tab-group-card" draggable="true" data-group-card="${grp.id}" style="--grp-color:${esc(grp.colourHex || "#6366F1")}">
        <div class="group-hdr" data-group="${grp.id}">
          <span style="width:8px;height:8px;border-radius:50%;background:${esc(grp.colourHex || "#6366F1")};flex-shrink:0"></span>
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(grp.name)}</span>
          <span class="addr-icon">${icon(grp.collapsed ? "chevRight" : "chevDown")}</span>
        </div>
        ${
          grp.collapsed
            ? ""
            : `<div class="group-children">
                ${childGrps.map((cg) => renderGroupTree(cg, depth + 1)).join("")}
                ${renderTabListOrSplits(gtabs, sets, s)}
              </div>`
        }
      </div>`;
    };

    const groupsEl = document.getElementById("groups-section");
    const rootGroups = spaceGroups.filter(
      (g) => (!g.parentId || !spaceGroups.some((p) => p.id === g.parentId)) && checkGroupVisible(g.id)
    );
    groupsEl.innerHTML = rootGroups.map((g) => renderGroupTree(g, 0)).join("");

    const ungrouped = normalTabs.filter((t) => !t.groupId);
    const tabsEl = document.getElementById("tabs-section");
    tabsEl.innerHTML =
      (pins.length > 0 || folders.length > 0 || rootGroups.length > 0 ? `<div class="section-divider"></div>` : "") +
      renderTabListOrSplits(ungrouped, sets, s);

    const newBtn = document.getElementById("btn-new-tab");
    newBtn.innerHTML = `<span class="addr-icon">${icon("plus")}</span><span>New Tab</span>`;
    newBtn.onclick = () => post({ type: "new_tab" });

    const orgBtn = document.getElementById("btn-organize-tabs");
    if (orgBtn) {
      orgBtn.innerHTML = icon("ai");
      orgBtn.onclick = () => post({ type: "auto_organize_tabs" });
    }

    // Smart Link Rule Suggestion toast (when moving tabs between Profiles/Spaces)
    const suggBar = document.getElementById("rule-suggestion-bar");
    if (suggBar) {
      const sugg = s.suggestedLinkRule;
      suggBar.classList.toggle("hidden", !sugg);
      if (sugg) {
        suggBar.innerHTML = `
          <div>Always open <strong>${esc(sugg.site)}</strong> in <span style="color:${esc(sugg.colourHex || "var(--accent)")}">${esc(sugg.spaceName)}</span>?</div>
          <div class="row gap-6">
            <button class="btn btn-primary" style="height:24px;padding:0 9px;font-size:11px" id="sugg-accept">Create Rule</button>
            <button class="btn" style="height:24px;padding:0 9px;font-size:11px" id="sugg-dismiss">Dismiss</button>
          </div>`;
        suggBar.querySelector("#sugg-accept").onclick = () => post({ type: "accept_rule_suggestion" });
        suggBar.querySelector("#sugg-dismiss").onclick = () => post({ type: "dismiss_rule_suggestion" });
      } else {
        suggBar.innerHTML = "";
      }
    }

    const sbScroll = document.getElementById("sidebar-scroll");
    if (sbScroll && !sbScroll.dataset.dblBound) {
      sbScroll.dataset.dblBound = "1";
      sbScroll.addEventListener("dblclick", (e) => {
        if (!e.target.closest("[data-tab], [data-folder], [data-group], [data-open-url], button")) {
          post({ type: "new_tab" });
        }
      });
    }

    // Wire tab & folder interactions inside sidebar
    document.querySelectorAll("#sidebar-scroll [data-tab]").forEach((el) => {
      const id = el.dataset.tab;
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-close-tab]")) {
          e.stopPropagation();
          post({ type: "close_tab", tabId: id });
          return;
        }
        el.blur?.();
        post({ type: "select_tab", tabId: id, focusContent: true });
      });
      el.addEventListener("dblclick", () => {
        if (sets.doubleClickToRename) {
          const cur = s.tabs.find((x) => x.id === id);
          openPromptModal({
            title: "Rename Tab",
            submitLabel: "Save",
            fields: [{ id: "name", label: "Tab Title", value: cur?.customName || cur?.title || "", placeholder: "Custom tab name…" }],
            onSubmit: ({ name }) => post({ type: "rename_tab", tabId: id, name }),
          });
        }
      });
      el.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        showTabContextMenu(e.clientX, e.clientY, id);
      });
    });

    document.querySelectorAll("[data-folder]").forEach((el) =>
      el.addEventListener("click", () => post({ type: "toggle_pin_folder", folderId: el.dataset.folder }))
    );
    document.querySelectorAll("[data-group]").forEach((el) =>
      el.addEventListener("click", () => post({ type: "toggle_group", groupId: el.dataset.group }))
    );

    // Drag & Drop: nest Tab Groups inside Tab Groups, move Tabs into Groups or Spaces
    document.querySelectorAll("[data-group-card]").forEach((card) => {
      const gid = card.dataset.groupCard;
      card.addEventListener("dragstart", (e) => {
        if (e.target.closest("[data-tab]")) return;
        e.stopPropagation();
        e.dataTransfer?.setData("text/plain", JSON.stringify({ kind: "group", id: gid }));
      });
      card.addEventListener("dragover", (e) => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.add("drag-over");
      });
      card.addEventListener("dragleave", () => card.classList.remove("drag-over"));
      card.addEventListener("drop", (e) => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.remove("drag-over");
        try {
          const payload = JSON.parse(e.dataTransfer?.getData("text/plain") || "{}");
          if (payload.kind === "tab" && payload.id) {
            post({ type: "move_tab_to_group", tabId: payload.id, groupId: gid });
          } else if (payload.kind === "group" && payload.id && payload.id !== gid) {
            post({ type: "nest_group", groupId: payload.id, parentId: gid });
          }
        } catch (_) {}
      });
    });
    if (tabsEl && !tabsEl.dataset.dropBound) {
      tabsEl.dataset.dropBound = "1";
      tabsEl.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (!e.target.closest("[data-tab]")) tabsEl.classList.add("section-drop-active");
      });
      tabsEl.addEventListener("dragleave", () => tabsEl.classList.remove("section-drop-active"));
      tabsEl.addEventListener("drop", (e) => {
        e.preventDefault();
        tabsEl.classList.remove("section-drop-active");
        try {
          const payload = JSON.parse(e.dataTransfer?.getData("text/plain") || "{}");
          if (payload.kind === "tab" && payload.id) {
            post({ type: "reorder_tab", tabId: payload.id, targetSection: "open" });
          } else if (payload.kind === "group" && payload.id) {
            post({ type: "nest_group", groupId: payload.id, parentId: null });
          }
        } catch (_) {}
      });
    }
    const favZone = document.getElementById("pins-fav-zone");
    if (favZone) {
      favZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (!e.target.closest("[data-tab]")) favZone.classList.add("section-drop-active");
      });
      favZone.addEventListener("dragleave", () => favZone.classList.remove("section-drop-active"));
      favZone.addEventListener("drop", (e) => {
        e.preventDefault();
        favZone.classList.remove("section-drop-active");
        try {
          const payload = JSON.parse(e.dataTransfer?.getData("text/plain") || "{}");
          if (payload.kind === "tab" && payload.id) {
            post({ type: "reorder_tab", tabId: payload.id, targetSection: "fav" });
          }
        } catch (_) {}
      });
    }
    const rowZone = document.getElementById("pins-row-zone");
    if (rowZone) {
      rowZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (!e.target.closest("[data-tab]")) rowZone.classList.add("section-drop-active");
      });
      rowZone.addEventListener("dragleave", () => rowZone.classList.remove("section-drop-active"));
      rowZone.addEventListener("drop", (e) => {
        e.preventDefault();
        rowZone.classList.remove("section-drop-active");
        try {
          const payload = JSON.parse(e.dataTransfer?.getData("text/plain") || "{}");
          if (payload.kind === "tab" && payload.id) {
            post({ type: "reorder_tab", tabId: payload.id, targetSection: "pin" });
          }
        } catch (_) {}
      });
    }
    document.querySelectorAll("#sidebar-scroll [data-tab]").forEach((el) => {
      el.setAttribute("draggable", "true");
      el.addEventListener("dragstart", (e) => {
        e.stopPropagation();
        requestAnimationFrame(() => el.classList.add("is-dragging"));
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer?.setData("text/plain", JSON.stringify({ kind: "tab", id: el.dataset.tab }));
      });
      el.addEventListener("dragend", () => {
        el.classList.remove("is-dragging");
        document.querySelectorAll(".drag-over-above, .drag-over-below, .section-drop-active").forEach((x) => {
          x.classList.remove("drag-over-above", "drag-over-below", "section-drop-active");
        });
      });
      el.addEventListener("dragover", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const r = el.getBoundingClientRect();
        const isAfter = el.classList.contains("pin-square")
          ? e.clientX > r.left + r.width / 2
          : e.clientY > r.top + r.height / 2;
        el.classList.toggle("drag-over-above", !isAfter);
        el.classList.toggle("drag-over-below", isAfter);
      });
      el.addEventListener("dragleave", () => {
        el.classList.remove("drag-over-above", "drag-over-below");
      });
      el.addEventListener("drop", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const wasAfter = el.classList.contains("drag-over-below");
        el.classList.remove("drag-over-above", "drag-over-below");
        try {
          const payload = JSON.parse(e.dataTransfer?.getData("text/plain") || "{}");
          if (payload.kind === "tab" && payload.id && payload.id !== el.dataset.tab) {
            post({
              type: "reorder_tab",
              tabId: payload.id,
              targetTabId: el.dataset.tab,
              position: wasAfter ? "after" : "before",
              targetSection: el.dataset.section || null,
            });
          }
        } catch (_) {}
      });
    });
    document.querySelectorAll("[data-open-url]").forEach((el) =>
      el.addEventListener("click", () => post({ type: "navigate", input: el.dataset.openUrl, newTab: true }))
    );

    // Compact Mini Media Control Pill above Sidebar Footer
    const mediaEl = document.getElementById("sidebar-media-pill");
    if (mediaEl) {
      const mp = s.mediaPlayer;
      mediaEl.classList.toggle("hidden", !mp);
      if (mp) {
        const key = `${mp.tabId}|${mp.url}|${mp.isPlaying}|${mp.isMuted}|${mp.title}`;
        if (mediaEl.dataset.mediaKey !== key) {
          mediaEl.dataset.mediaKey = key;
          mediaEl.innerHTML = `
            <button type="button" class="media-pill-btn media-pill-fav" id="mp-focus" title="Switch to ${esc(mp.title || mp.url)}">${renderFaviconImg(mp.url, mp.title || "Media", 16)}</button>
            <button type="button" class="media-pill-btn media-pill-sec" id="mp-prev" title="Rewind 10s / Previous">${icon("mediaRewind")}</button>
            <button type="button" class="media-pill-btn media-pill-play" id="mp-play" title="${mp.isPlaying ? "Pause" : "Play"}">${icon(mp.isPlaying ? "mediaPause" : "mediaPlay")}</button>
            <button type="button" class="media-pill-btn media-pill-sec" id="mp-next" title="Forward 10s / Next">${icon("mediaForward")}</button>
            <button type="button" class="media-pill-btn" id="mp-mute" title="${mp.isMuted ? "Unmute" : "Mute"}">${icon(mp.isMuted ? "mediaVolOff" : "mediaVolOn")}</button>
          `;
          mediaEl.querySelector("#mp-focus").onclick = () => post({ type: "media_control", tabId: mp.tabId, action: "focus" });
          mediaEl.querySelector("#mp-prev").onclick = () => post({ type: "media_control", tabId: mp.tabId, action: "prev" });
          mediaEl.querySelector("#mp-play").onclick = () => post({ type: "media_control", tabId: mp.tabId, action: "toggle" });
          mediaEl.querySelector("#mp-next").onclick = () => post({ type: "media_control", tabId: mp.tabId, action: "next" });
          mediaEl.querySelector("#mp-mute").onclick = () => post({ type: "media_control", tabId: mp.tabId, action: "mute" });
          mediaEl.oncontextmenu = (e) => {
            e.preventDefault();
            post({ type: "media_control", tabId: mp.tabId, action: "dismiss" });
          };
        }
      } else {
        mediaEl.dataset.mediaKey = "";
        mediaEl.innerHTML = "";
      }
    }

    // Image 5 optional Bottom-Left Home & Bookmarks Shortcuts + Space Dots + Footer Tools
    const leftNav = document.getElementById("footer-left-nav");
    if (leftNav) {
      const showQuick = Boolean(sets.sidebarFooterHomeBookmarks);
      leftNav.classList.toggle("hidden", !showQuick);
      if (showQuick) {
        const isHomeActive = Boolean(activeTab && !activeTab.url);
        const isBmActive = Boolean(activeTab && (activeTab.url === "search://bookmarks" || activeTab.internalPage === "bookmarks"));
        leftNav.innerHTML = `
          <button type="button" class="footer-quick-btn ${isHomeActive ? "active" : ""}" id="btn-footer-home" title="Home">${icon("home")}</button>
          <button type="button" class="footer-quick-btn ${isBmActive ? "active" : ""}" id="btn-footer-bm" title="Bookmarks">${icon("bookmark")}</button>
        `;
        leftNav.querySelector("#btn-footer-home").onclick = () => {
          post({ type: "navigate", input: "", newTab: false, targetTabId: activeTab?.id });
        };
        leftNav.querySelector("#btn-footer-bm").onclick = () => {
          post({ type: "navigate", input: "search://bookmarks", newTab: false });
        };
      } else {
        leftNav.innerHTML = "";
      }
    }

    // Space Dots + Crisp SVG Footer Tools
    const dotsEl = document.getElementById("space-dots");
    dotsEl.innerHTML = `
      <div class="space-dots-scroll">
        ${s.spaces
          .map(
            (sp) =>
              `<button class="space-dot ${sp.id === s.activeSpaceId ? "active" : ""}" style="background:${esc(sp.colourHex)}" data-space="${sp.id}" title="${esc(sp.name)}"></button>`
          )
          .join("")}
      </div>
      <button class="icon-btn" id="btn-add-space" title="Space Options / New Space">${icon("plus")}</button>
    `;

    dotsEl.querySelectorAll("[data-space]").forEach((d) => {
      d.addEventListener("click", () => post({ type: "select_space", spaceId: d.dataset.space }));
      d.addEventListener("dragover", (e) => e.preventDefault());
      d.addEventListener("drop", (e) => {
        e.preventDefault();
        try {
          const payload = JSON.parse(e.dataTransfer?.getData("text/plain") || "{}");
          if (payload.kind === "tab" && payload.id) {
            post({ type: "move_tab_to_space", tabId: payload.id, spaceId: d.dataset.space });
          }
        } catch (_) {}
      });
      d.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        state.spacePickerId = d.dataset.space;
        openModal("spacepicker");
      });
    });
    dotsEl.querySelector("#btn-add-space").addEventListener("click", () => {
      state.spacePickerId = s.activeSpaceId;
      openModal("spacepicker");
    });

    const footerEl = document.getElementById("footer-tools");
    const activeDl = (s.downloads || []).some((d) => d.state === "downloading");
    const activeHost = hostOf(s.tabs?.find((t) => t.id === s.activeTabId)?.url || "");
    const duskDisabledForHost = activeHost
      ? (sets.duskDisabledHosts || []).some((h) => h.toLowerCase() === activeHost.toLowerCase())
      : false;
    const duskActiveHere = Boolean(sets.darkenLightPages && !s.duskPaused && !duskDisabledForHost);

    footerEl.innerHTML = `
      ${
        sets.alwaysShowDownloadsButton || (s.downloads || []).length > 0
          ? `<button class="icon-btn ${activeDl ? "active" : ""}" id="btn-dl-pop" title="Downloads">${icon("downloads")}</button>`
          : ""
      }
      <button class="icon-btn" id="btn-priv-tab" title="New Private Tab (Ctrl+Shift+N)">${icon("private")}</button>
      <button class="icon-btn ${duskActiveHere ? "active" : ""}" id="btn-dusk-tog" title="Toggle Dusk Darkening (Ctrl+Shift+D)">${icon("dusk")}</button>
      <button class="icon-btn" id="btn-settings" title="Settings (Ctrl+,)">${icon("settings")}</button>
    `;
    footerEl.querySelector("#btn-dl-pop")?.addEventListener("click", () => {
      if (sets.downloadsOpening === "tab") post({ type: "navigate", input: "search://downloads", newTab: true });
      else openModal("downloads");
    });
    footerEl.querySelector("#btn-priv-tab").addEventListener("click", () => post({ type: "new_tab", private: true }));
    footerEl.querySelector("#btn-dusk-tog").addEventListener("click", () => {
      const nextOn = !duskActiveHere;
      const filteredHosts = activeHost
        ? (sets.duskDisabledHosts || []).filter((h) => h.toLowerCase() !== activeHost.toLowerCase())
        : sets.duskDisabledHosts || [];
      post({
        type: "update_settings",
        patch: nextOn
          ? { darkenLightPages: true, darkenPaused: false, duskDisabledHosts: filteredHosts }
          : { darkenLightPages: false },
      });
    });
    footerEl.querySelector("#btn-settings").addEventListener("click", () => {
      post({ type: "trigger_command", commandId: "app.settings" });
    });
  }

  function liveWorkBadge(url) {
    if (!url || url.startsWith("search://")) return "";
    const low = url.toLowerCase();
    if (low.includes("github.com") && low.includes("/pull")) return "PR";
    if (low.includes("github.com") && low.includes("/issues")) return "Issue";
    if (low.includes("notion.so") || low.includes("notion.site")) return "Notion";
    if (low.includes("figma.com")) return "Figma";
    if (low.includes("docs.google.com")) return "Doc";
    if (low.includes("linear.app")) return "Linear";
    return "";
  }

  function renderTabRowHtml(t, idx, sets) {
    const cls = [
      "tab-row",
      t.id === state.s.activeTabId ? "active" : "",
      sets.roomyTabs ? "roomy" : "",
      t.isSleeping && sets.dimSleepingTabs ? "sleeping" : "",
      t.isPrivate ? "private" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const title = t.customName || t.title || t.url || "New Tab";
    const workTag = liveWorkBadge(t.url);
    const pct =
      sets.showReadingProgress && t.id === state.s.activeTabId && (t.readProgress || 0) > 0.01
        ? Math.round(Math.min(1, Math.max(0, t.readProgress)) * 100)
        : 0;
    return `
      <div class="${cls}" data-tab="${t.id}" title="${esc(t.url || title)}">
        ${pct > 0 ? `<span class="tab-read-progress" style="width:${pct}%"></span>` : ""}
        ${tabGlyphHtml(t)}
        <span class="tab-title">${esc(title)}</span>
        ${workTag ? `<span class="live-work-badge">${workTag}</span>` : ""}
        ${isLiveTabLoading(t) ? `<span class="tab-load-dot" title="Loading…"></span>` : ""}
        ${t.isSleeping ? `<span class="addr-icon" title="Sleeping (RAM saved)">${icon("moon")}</span>` : ""}
        ${t.isPlayingAudio ? `<span class="addr-icon">${icon(t.isMuted ? "muted" : "volume")}</span>` : ""}
        ${sets.showTabShortcutNumbers && idx < 8 ? `<span class="tab-shortcut-num">${idx + 1}</span>` : ""}
        <button class="tab-close" data-close-tab="${t.id}" title="Close Tab">${icon("close")}</button>
      </div>`;
  }

  function renderTabListOrSplits(list, sets, s) {
    const splitMap = new Map(
      (s.splits || []).filter((sp) => sp.tabIds && sp.tabIds.length > 1).map((sp) => [sp.id, sp])
    );
    const tabById = new Map((s.tabs || []).map((t) => [t.id, t]));
    const renderedSplits = new Set();
    let out = "";
    list.forEach((t, idx) => {
      const sp = t.splitId ? splitMap.get(t.splitId) : null;
      if (sp) {
        if (renderedSplits.has(sp.id)) return;
        renderedSplits.add(sp.id);
        const halves = sp.tabIds.map((pid) => tabById.get(pid)).filter(Boolean);
        if (halves.length > 1) {
          out += `<div class="split-tab-pill" data-split-group="${sp.id}">
            ${halves
              .map((pt) => {
                const pTitle = pt.customName || pt.title || hostOf(pt.url) || "New Tab";
                return `<div class="split-tab-half ${pt.id === s.activeTabId ? "active" : ""}" data-tab="${pt.id}" title="${esc(pt.url || pTitle)}">
                  ${tabGlyphHtml(pt)}
                  <span class="tab-title">${esc(pTitle)}</span>
                  <button class="tab-close" data-close-tab="${pt.id}" title="Close Split Pane">${icon("close")}</button>
                </div>`;
              })
              .join("")}
          </div>`;
          return;
        }
      }
      out += renderTabRowHtml(t, idx, sets);
    });
    return out;
  }

  function renderTopbar(s) {
    const sets = s.settings;
    const isTop = sets.tabsLayout === "top" || s.sidebarFolded;
    const tbLeft = document.getElementById("topbar-left");
    const tbCenter = document.getElementById("topbar-center");
    const tbRight = document.getElementById("topbar-right");
    const activeTab = s.tabs.find((t) => t.id === s.activeTabId);

    if (isTop) {
      tbLeft.innerHTML = `
        <button class="icon-btn" id="top-fold" title="Show/Hide Sidebar">${icon("fold")}</button>
        <button class="icon-btn" id="top-back" title="Back">${icon("back")}</button>
        <button class="icon-btn" id="top-fwd" title="Forward">${icon("forward")}</button>
        <button class="icon-btn" id="top-rel" title="Reload">${icon("reload")}</button>
      `;
      tbLeft.querySelector("#top-fold").onclick = () => post({ type: "toggle_sidebar_fold" });
      tbLeft.querySelector("#top-back").onclick = () => post({ type: "trigger_command", commandId: "view.back" });
      tbLeft.querySelector("#top-fwd").onclick = () => post({ type: "trigger_command", commandId: "view.forward" });
      tbLeft.querySelector("#top-rel").onclick = () => post({ type: "trigger_command", commandId: "view.reload" });

      if (sets.tabsLayout === "top") {
        const spaceTabs = s.tabs.filter((t) => t.spaceId === s.activeSpaceId);
        tbCenter.innerHTML = `
          <div class="topbar-tabs-strip">
            ${spaceTabs
              .map(
                (t) => `<button class="top-tab-chip ${t.id === s.activeTabId ? "active" : ""}" data-top-tab="${t.id}">
                ${tabGlyphHtml(t)}
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.customName || t.title || "New Tab")}</span>
              </button>`
              )
              .join("")}
            <button class="icon-btn" id="top-new-tab" title="New Tab">${icon("plus")}</button>
          </div>
          <button class="address-pill" style="width:240px;margin:0" id="top-addr">
            <span class="addr-icon">${icon("search")}</span>
            <span class="addr-text">${esc(hostOf(activeTab?.url) || activeTab?.url || "Search…")}</span>
          </button>`;
        tbCenter.querySelectorAll("[data-top-tab]").forEach((b) =>
          b.addEventListener("click", () => post({ type: "select_tab", tabId: b.dataset.topTab }))
        );
        tbCenter.querySelector("#top-new-tab").onclick = () => post({ type: "new_tab" });
        tbCenter.querySelector("#top-addr").onclick = () => openOmnibox(activeTab?.url || "");
      } else {
        tbCenter.innerHTML = `<button class="address-pill" style="max-width:420px;margin:0" id="top-addr">
          <span class="addr-icon">${icon(activeTab?.url?.startsWith("https") ? "lock" : "search")}</span>
          <span class="addr-text">${esc(activeTab?.url || "Search or enter website…")}</span>
        </button>`;
        tbCenter.querySelector("#top-addr").onclick = () => openOmnibox(activeTab?.url || "");
      }
    } else {
      const blockedCount = (activeTab && s.blockedCounts?.[activeTab.id]) || 0;
      const loadingNow = isLiveTabLoading(activeTab);
      tbLeft.innerHTML = `
        <button class="icon-btn" id="bar-fold" title="Fold Sidebar (Ctrl+S)">${icon("fold")}</button>
        <button class="icon-btn" id="bar-back" title="Back (Alt+Left)">${icon("back")}</button>
        <button class="icon-btn" id="bar-fwd" title="Forward (Alt+Right)">${icon("forward")}</button>
        <button class="icon-btn" id="bar-rel" title="${loadingNow ? "Stop Loading" : "Reload (Ctrl+R)"}">${icon(loadingNow ? "close" : "reload")}</button>
      `;
      tbLeft.querySelector("#bar-fold").onclick = () => post({ type: "toggle_sidebar_fold" });
      tbLeft.querySelector("#bar-back").onclick = () => post({ type: "trigger_command", commandId: "view.back" });
      tbLeft.querySelector("#bar-fwd").onclick = () => post({ type: "trigger_command", commandId: "view.forward" });
      tbLeft.querySelector("#bar-rel").onclick = () => {
        if (loadingNow) post({ type: "stop_loading", tabId: activeTab.id });
        else post({ type: "trigger_command", commandId: "view.reload" });
      };

      const addrDisplay = activeTab?.url ? formatAtRestHtml(activeTab.url) : "Search or enter website…";
      tbCenter.innerHTML = `
        <div class="page-toolbar-pill" id="top-addr" title="Open Location (Ctrl+L)">
          <span class="addr-icon">${icon(activeTab?.url?.startsWith("https") ? "lock" : "search")}</span>
          <span class="addr-text">${addrDisplay}</span>
          ${activeTab?.url ? `<button type="button" class="icon-btn" style="width:auto;padding:0 4px;height:20px" id="top-shield" title="Shield Ad & Tracker Blocker">${icon("shield")}${blockedCount > 0 ? `<span class="shield-count-pill">${blockedCount}</span>` : ""}</button>` : ""}
          <button type="button" class="icon-btn" style="width:20px;height:20px" id="top-split" title="Split View (Ctrl+Alt+N)">${icon("split")}</button>
        </div>`;
      tbCenter.querySelector("#top-addr").onclick = (e) => {
        if (e.target.closest("#top-shield")) {
          e.stopPropagation();
          openModal("sitecard");
          return;
        }
        if (e.target.closest("#top-split")) {
          e.stopPropagation();
          post({ type: "create_split" });
          return;
        }
        openOmnibox(activeTab?.url || "");
      };
    }

    const nextMeeting = (s.meetings || [])
      .filter((m) => m.spaceId === s.activeSpaceId)
      .map((m) => ({ ...m, minsLeft: Math.round((new Date(m.startUtc).getTime() - Date.now()) / 60000) }))
      .filter((m) => m.minsLeft >= -15 && m.minsLeft <= 120)
      .sort((a, b) => a.minsLeft - b.minsLeft)[0];

    tbRight.innerHTML = `
      ${nextMeeting ? `<button class="meeting-countdown-pill" id="btn-next-meeting" title="Open ${esc(nextMeeting.title)} Split">${icon("history")}<span>${esc(nextMeeting.title)} · ${nextMeeting.minsLeft <= 0 ? "Now" : `${nextMeeting.minsLeft}m`}</span></button>` : ""}
      <button class="icon-btn" id="btn-hub-quick" title="Meetings & Split Layouts">${icon("split")}</button>
      <button class="icon-btn" id="btn-decks-quick" title="Decks Studio">${icon("reader")}</button>
      ${sets.aiEnabled ? `<button class="icon-btn ${sets.showSidePanel ? "active" : ""}" id="btn-ai-quick" title="AI Assistant (Ctrl+Alt+S)">${icon("ai")}</button>` : ""}
      ${!sets.hideExtensionsButton && s.extensions?.length ? `<button class="icon-btn" id="btn-ext-quick" title="Extensions">${icon("puzzle")}</button>` : ""}
      ${!sets.hideBookmarksButton ? `<button class="icon-btn" id="btn-bm-quick" title="Bookmark Page">${icon("bookmark")}</button>` : ""}
      <button class="icon-btn" id="btn-switcher-quick" title="Switch Tabs (Ctrl+K)">${icon("layers")}</button>
      <div class="window-btns">
        <button class="win-btn" id="win-min" title="Minimize">${icon("min")}</button>
        <button class="win-btn" id="win-max" title="${s.isMaximized ? "Restore" : "Maximize"}">${icon(s.isMaximized ? "restore" : "max")}</button>
        <button class="win-btn close" id="win-close" title="Close">${icon("close")}</button>
      </div>
    `;
    tbRight.querySelector("#btn-next-meeting")?.addEventListener("click", () => {
      post({ type: "open_meeting_split", meetingId: nextMeeting.id });
    });
    tbRight.querySelector("#btn-hub-quick").addEventListener("click", () => openModal("workspacehub"));
    tbRight.querySelector("#btn-decks-quick").addEventListener("click", () => openModal("decks"));
    tbRight.querySelector("#btn-ai-quick")?.addEventListener("click", () => {
      post({ type: sets.showSidePanel ? "close_side_panel" : "open_side_panel", url: "ai://assistant" });
    });
    tbRight.querySelector("#btn-ext-quick")?.addEventListener("click", () => {
      post({ type: "navigate", input: "search://settings", newTab: true });
      state.settingsCat = "extensions";
    });
    tbRight.querySelector("#btn-bm-quick")?.addEventListener("click", () => post({ type: "bookmark_toggle" }));
    tbRight.querySelector("#btn-switcher-quick").addEventListener("click", () => openModal("switcher"));
    tbRight.querySelector("#win-min").onclick = () => post({ type: "window_cmd", action: "minimize" });
    tbRight.querySelector("#win-max").onclick = () => post({ type: "window_cmd", action: "maximize" });
    tbRight.querySelector("#win-close").onclick = () => post({ type: "window_cmd", action: "close" });
  }

  function renderBookmarksBar(s) {
    const bar = document.getElementById("bookmarks-bar");
    const activeTab = s.tabs.find((t) => t.id === s.activeTabId);
    const isNewTab = !activeTab?.url;
    const items = s.bookmarks?.children || [];
    const show = Boolean(
      s.settings.showBookmarksBar &&
      items.length > 0 &&
      (!s.settings.bookmarksNewTabOnly || isNewTab)
    );
    bar.classList.toggle("hidden", !show);
    if (!show) return;
    bar.innerHTML = items
      .slice(0, 20)
      .map((node) =>
        node.url
          ? `<button class="bm-pill" data-bm-url="${esc(node.url)}">
               ${renderFaviconImg(node.url, node.title, 13)}
               ${s.settings.bookmarksIconsOnly ? "" : `<span>${esc(node.title)}</span>`}
             </button>`
          : `<button class="bm-pill" data-bm-folder="${node.id}">
               <span class="addr-icon">${icon("folder")}</span>
               <span>${esc(node.title)}</span>
             </button>`
      )
      .join("");
    bar.querySelectorAll("[data-bm-url]").forEach((b) =>
      b.addEventListener("click", () => post({ type: "navigate", input: b.dataset.bmUrl }))
    );
  }

  function renderStageContent(s) {
    const stage = document.getElementById("stage-slot");
    const cardMode = s.settings.pageAsCard && (!s.isFullscreen || s.settings.keepCardInFullScreen);
    stage.classList.toggle("flat-card", !cardMode);

    const activeTab = s.tabs.find((t) => t.id === s.activeTabId);
    const homeEl = document.getElementById("home-view");
    const intEl = document.getElementById("internal-view");
    const splitEl = document.getElementById("split-chrome");

    const url = activeTab?.url || "";
    const internal = activeTab?.internalPage || "none";
    const activeSplit = activeTab?.splitId
      ? (s.splits || []).find((sp) => sp.id === activeTab.splitId && sp.tabIds.length > 1)
      : null;
    const loadTrack = document.getElementById("stage-loading-track");
    const errEl = document.getElementById("stage-error-card");
    if (loadTrack) {
      loadTrack.classList.toggle("hidden", !isLiveTabLoading(activeTab));
    }

    if (activeSplit) {
      homeEl.classList.add("hidden");
      intEl.classList.add("hidden");
      errEl?.classList.add("hidden");
      renderSplitChrome(s, activeTab);
    } else if (!url) {
      intEl.classList.add("hidden");
      splitEl.classList.add("hidden");
      errEl?.classList.add("hidden");
      homeEl.classList.remove("hidden");
      renderHomeView(s);
    } else if (internal !== "none" || url.startsWith("search://")) {
      homeEl.classList.add("hidden");
      splitEl.classList.add("hidden");
      errEl?.classList.add("hidden");
      intEl.classList.remove("hidden");
      renderInternalPage(s, url);
    } else {
      homeEl.classList.add("hidden");
      intEl.classList.add("hidden");
      renderSplitChrome(s, activeTab);
      if (errEl) {
        if (activeTab?.loadError) {
          errEl.classList.remove("hidden");
          errEl.innerHTML = `<div class="error-card-inner">
            <div class="welcome-squircle" style="width:64px;height:64px;border-radius:16px;font-size:24px">${icon("globe")}</div>
            <h3 style="font:600 19px/1.2 var(--font-ui)">We couldn't open that page</h3>
            <p style="font-size:13px;color:var(--text-secondary);line-height:1.5">${esc(activeTab.loadError)}</p>
            <div class="row gap-8" style="margin-top:6px">
              <button class="btn" id="err-dismiss">Dismiss</button>
              <button class="btn" id="err-search">Search Google</button>
              <button class="btn btn-primary" id="err-retry">Try Again</button>
            </div>
          </div>`;
          errEl.querySelector("#err-dismiss").onclick = () => post({ type: "dismiss_tab_error", tabId: activeTab.id });
          errEl.querySelector("#err-search").onclick = () => {
            post({ type: "dismiss_tab_error", tabId: activeTab.id });
            post({ type: "navigate", input: hostOf(url) || url });
          };
          errEl.querySelector("#err-retry").onclick = () => post({ type: "trigger_command", commandId: "view.reload" });
        } else {
          errEl.classList.add("hidden");
          errEl.innerHTML = "";
        }
      }
    }
  }

  const HOME_GRADIENTS = [
    ["dusk", "Dusk", ["#0F172A", "#4C1D95"]],
    ["sea", "Sea", ["#0F2942", "#0D9488"]],
    ["peach", "Peach", ["#4A1942", "#EA580C"]],
    ["mint", "Mint", ["#064E3B", "#10B981"]],
    ["mono", "Mono", ["#18181B", "#3F3F46"]],
    ["aurora", "Aurora", ["#042f2e", "#3b82f6"]],
    ["sunset", "Sunset", ["#431407", "#db2777"]],
    ["cyber", "Cyber", ["#1e1b4b", "#ec4899"]],
    ["crimson", "Crimson", ["#2e0514", "#dc2626"]],
  ];

  const HOME_SOLID_SWATCHES = [
    "#1E293B", "#0F172A", "#18181B", "#1E1B4B", "#064E3B", "#4A1942", "#3B0764", "#27272A",
  ];

  const HOME_THEMES = [
    ["off", "Clean / Off", "#1e293b"],
    ["horizonBlue", "Horizon Blue", "#1d4ed8"],
    ["northernLights", "Northern Lights", "#22d3ee"],
    ["auroraMesh", "Aurora Mesh", "#6366f1"],
    ["alpineDawn", "Alpine Dawn", "#f59e0b"],
    ["sakuraBloom", "Sakura Bloom", "#f472b6"],
    ["deepOcean", "Deep Ocean", "#06b6d4"],
    ["cyberpunkGrid", "Cyberpunk Grid", "#ec4899"],
    ["volcanicEmber", "Volcanic Ember", "#f97316"],
    ["goldenHour", "Golden Hour", "#fbbf24"],
    ["paperEditorial", "Paper Editorial", "#94a3b8"],
    ["openRoad", "Open Road", "#3b82f6"],
    ["desertHighway", "Desert Highway", "#d97706"],
    ["coastalCliffs", "Coastal Cliffs", "#2563eb"],
    ["mountainLake", "Mountain Lake", "#38bdf8"],
    ["riceTerraces", "Rice Terraces", "#22c55e"],
    ["saturnRise", "Saturn Rise", "#818cf8"],
    ["moonscape", "Moonscape", "#94a3b8"],
    ["cityAtNight", "City at Night", "#f43f5e"],
    ["monsoonForest", "Monsoon Forest", "#10b981"],
    ["stickers", "Sticker Canvas", "#a78bfa"],
    ["gradient", "Gradient", "#8b5cf6"],
    ["solid", "Solid Colour", "#334155"],
  ];

  function buildHomeBackdropHtml(sets, themeOverride = null, opOverride = null) {
    const t = themeOverride || sets.homeTheme || "off";
    const op = opOverride !== null ? opOverride : Math.max(0.15, Math.min(1.0, sets.homeIntensity ?? 0.65));
    if (t === "off") return "";
    if (t === "solid") {
      return `<div class="home-backdrop-svg" style="background:${esc(sets.homeSolidHex || "#1E293B")};opacity:${op}"></div>`;
    }
    if (t === "gradient") {
      const found = HOME_GRADIENTS.find(([id]) => id === sets.homeGradientPreset);
      const pair = found ? found[2] : [sets.homeGradientHexA || "#0F172A", sets.homeGradientHexB || "#4C1D95"];
      return `<div class="home-backdrop-svg" style="background:linear-gradient(${sets.homeGradientAngle || 135}deg,${pair[0]},${pair[1]});opacity:${op}"></div>`;
    }
    if (t === "auroraMesh") {
      return `<div class="home-backdrop-svg" style="opacity:${op};background:radial-gradient(60% 55% at 22% 24%,rgba(56,189,248,0.45),transparent 65%),radial-gradient(55% 60% at 78% 28%,rgba(168,85,247,0.42),transparent 68%),radial-gradient(65% 55% at 52% 84%,rgba(16,185,129,0.34),transparent 70%),#090d16"></div>`;
    }
    if (t === "horizonBlue") {
      return `<div class="home-backdrop-svg" style="opacity:${op};background:radial-gradient(92% 55% at 50% 106%,rgba(232,242,255,0.92) 0%,rgba(104,160,255,0.62) 28%,transparent 64%),radial-gradient(75% 60% at 50% 62%,rgba(29,78,216,0.78),transparent 75%),linear-gradient(180deg,#030712 0%,#081744 45%,#1d4ed8 80%,#dbeafe 100%)"></div>`;
    }
    if (t === "paperEditorial") {
      return `<div class="home-backdrop-svg" style="opacity:${op};background-image:radial-gradient(rgba(148,163,184,0.22) 1px,transparent 1px);background-size:22px 22px"></div>`;
    }
    if (t === "stickers") {
      const count = themeOverride ? 5 : Math.round(8 + (sets.homeDensity ?? 0.5) * 14);
      const scale = themeOverride ? 0.55 : (sets.homeScale ?? 1.0);
      const packShapes = {
        ocean: ["globe", "layers", "bookmark", "ai"],
        music: ["volume", "ai", "bookmark", "search"],
        jungle: ["globe", "bookmark", "layers", "rss"],
        retroTech: ["code", "keyboard", "puzzle", "key"],
      };
      const shapes = packShapes[sets.homeStickerPack] || ["search", "ai", "globe", "bookmark", "rss", "puzzle", "key", "layers"];
      let items = "";
      for (let i = 0; i < count; i++) {
        const x = ((i * 37 + 11) % 86) + 5;
        const y = ((i * 53 + 17) % 78) + 8;
        const rot = (i * 29) % 45 - 22;
        items += `<div style="position:absolute;left:${x}%;top:${y}%;width:${Math.round(28 * scale)}px;height:${Math.round(28 * scale)}px;opacity:${0.22 * op};transform:rotate(${rot}deg);color:var(--accent)">${icon(shapes[i % shapes.length])}</div>`;
      }
      return `<div class="home-backdrop-svg">${items}</div>`;
    }
    const landscapes = {
      openRoad: ["#0d1526", "#2563eb", "M0 240 L480 155 L960 240 L960 320 L0 320 Z", "M450 320 L480 165 L510 320 Z", ""],
      desertHighway: ["#291518", "#ea580c", "M0 270 Q320 200 640 250 T960 225 L960 320 L0 320 Z", "M435 320 L480 225 L525 320 Z", "<circle cx='720' cy='105' r='44' fill='#fb923c' opacity='0.28'/>"],
      coastalCliffs: ["#0c1f2e", "#0284c7", "M0 240 L260 145 L500 220 L780 135 L960 210 L960 320 L0 320 Z", "M0 280 Q480 260 960 285 L960 320 L0 320 Z", ""],
      mountainLake: ["#0f172a", "#38bdf8", "M0 230 L180 110 L360 200 L580 85 L780 185 L960 120 L960 320 L0 320 Z", "M0 245 H960 V320 H0 Z", "<circle cx='210' cy='72' r='22' fill='#bae6fd' opacity='0.24'/>"],
      riceTerraces: ["#06221a", "#16a34a", "M0 190 Q480 245 960 190 L960 320 L0 320 Z", "M0 245 Q480 288 960 245 L960 320 L0 320 Z", ""],
      northernLights: ["#050814", "#22d3ee", "M0 150 Q240 35 480 135 T960 95 L960 205 Q720 135 480 195 T0 215 Z", "M0 270 L320 225 L640 265 L960 220 L960 320 L0 320 Z", "<circle cx='180' cy='60' r='2' fill='#fff' opacity='0.6'/><circle cx='760' cy='48' r='2' fill='#fff' opacity='0.5'/>"],
      saturnRise: ["#080b18", "#6366f1", "M120 265 A260 260 0 0 1 840 265 Z", "", "<ellipse cx='480' cy='210' rx='360' ry='36' fill='none' stroke='#a5b4fc' stroke-width='5' opacity='0.28' transform='rotate(-10 480 210)'/>"],
      moonscape: ["#0d1117", "#64748b", "M0 255 Q280 205 560 245 T960 225 L960 320 L0 320 Z", "", "<circle cx='710' cy='85' r='36' fill='#e2e8f0' opacity='0.24'/>"],
      cityAtNight: ["#090d16", "#f43f5e", "M40 320 V190 H110 V320 M140 320 V140 H220 V320 M250 320 V210 H340 V320 M380 320 V110 H470 V320 M520 320 V170 H620 V320 M660 320 V130 H760 V320 M800 320 V200 H900 V320", "", "<circle cx='175' cy='165' r='2' fill='#fde047' opacity='0.7'/><circle cx='425' cy='140' r='2' fill='#fde047' opacity='0.7'/>"],
      monsoonForest: ["#061c18", "#059669", "M0 220 Q300 165 600 215 T960 185 L960 320 L0 320 Z", "M0 275 Q360 230 960 270 L960 320 L0 320 Z", ""],
      alpineDawn: ["#1f1024", "#f59e0b", "M0 250 L210 130 L420 215 L660 95 L960 235 L960 320 L0 320 Z", "M0 285 Q480 245 960 285 L960 320 L0 320 Z", "<circle cx='660' cy='140' r='64' fill='#fbbf24' opacity='0.24'/>"],
      sakuraBloom: ["#1e1026", "#f472b6", "M0 255 Q280 190 580 235 T960 210 L960 320 L0 320 Z", "", "<circle cx='180' cy='88' r='8' fill='#f9a8d4' opacity='0.35'/><circle cx='390' cy='58' r='6' fill='#fbcfe8' opacity='0.3'/><circle cx='780' cy='102' r='9' fill='#f472b6' opacity='0.32'/><circle cx='640' cy='72' r='5' fill='#fbcfe8' opacity='0.28'/>"],
      deepOcean: ["#031525", "#06b6d4", "M0 195 Q240 160 480 195 T960 185 L960 320 L0 320 Z", "M0 245 Q260 220 520 245 T960 240 L960 320 L0 320 Z", "<path d='M320 0 L410 320 H250 Z' fill='#67e8f9' opacity='0.07'/><path d='M620 0 L740 320 H540 Z' fill='#67e8f9' opacity='0.06'/>"],
      cyberpunkGrid: ["#120726", "#ec4899", "M0 215 H960 V320 H0 Z", "M480 215 L0 320 M480 215 L220 320 M480 215 L740 320 M480 215 L960 320", "<circle cx='480' cy='175' r='58' fill='#f43f5e' opacity='0.28'/>"],
      volcanicEmber: ["#160c0c", "#f97316", "M0 255 L260 155 L480 210 L730 140 L960 245 L960 320 L0 320 Z", "", "<circle cx='280' cy='110' r='3' fill='#fdba74' opacity='0.5'/><circle cx='620' cy='85' r='4' fill='#fb923c' opacity='0.45'/>"],
      goldenHour: ["#2c120d", "#fbbf24", "M0 235 Q320 185 640 225 T960 205 L960 320 L0 320 Z", "M0 278 Q440 245 960 272 L960 320 L0 320 Z", "<circle cx='480' cy='130' r='52' fill='#fde047' opacity='0.26'/>"],
    };
    const [c1, c2, p1, p2, extra] = landscapes[t] || landscapes.northernLights;
    const gid = `hb-${t}-${themeOverride ? "m" : "f"}`;
    return `<svg class="home-backdrop-svg" viewBox="0 0 960 320" preserveAspectRatio="xMidYMid slice" style="opacity:${op}">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}" stop-opacity="0.52"/></linearGradient></defs>
      <rect width="960" height="320" fill="url(#${gid})"/>
      ${extra || ""}
      ${p1 ? `<path d="${p1}" fill="${c2}" opacity="0.28"/>` : ""}
      ${p2 ? `<path d="${p2}" fill="#ffffff" opacity="0.12" stroke="${c2}" stroke-opacity="0.2"/>` : ""}
    </svg>`;
  }

  function renderHomeView(s) {
    const el = document.getElementById("home-view");
    const sets = s.settings;
    const activeInp = document.activeElement?.id === "home-input";
    const typedDraft = activeInp ? document.activeElement.value : "";
    if (activeInp) {
      // Never destroy #home-input while user is actively typing
      return;
    }

    const activeSpace = (s.spaces || []).find((sp) => sp.id === s.activeSpaceId);
    const effectiveTheme = activeSpace?.homeTheme || sets.homeTheme || "off";
    const effectiveSets = { ...sets, homeTheme: effectiveTheme };
    const now = new Date();
    const hr = now.getHours();
    const greet = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const activeThemeEntry = HOME_THEMES.find(([id]) => id === effectiveTheme) || HOME_THEMES[0];

    // Deduplicate recent visited sites by host + clean label for crisp wrapped pills
    const seenHosts = new Set();
    const pills = [];
    for (const hv of s.history || []) {
      const h = hostOf(hv.url).replace(/^www\./, "");
      if (!h || seenHosts.has(h)) continue;
      seenHosts.add(h);
      const label = (hv.title && hv.title.length < 28 ? hv.title : h);
      pills.push({ url: hv.url, host: h, label });
      if (pills.length >= 8) break;
    }

    const bmPills = (s.bookmarks?.children || []).filter((b) => b.url).slice(0, 8);
    const engLabel = ENGINE_LABELS[sets.searchEngine] || sets.searchEngine || "Google";

    if (effectiveTheme === "horizonBlue") {
      el.innerHTML = `
        ${buildHomeBackdropHtml(effectiveSets)}
        <div class="home-content home-hero-horizon">
          <div class="horizon-clean-mark" aria-label="BrexSearch">${LOGOMARK_SVG}</div>
          <div class="home-composer-card" id="home-omnibox-trigger">
            <input id="home-input" class="home-composer-input" placeholder="Search ${esc(engLabel)}, enter a website URL, or >command…" value="${esc(typedDraft)}" autocomplete="off" />
            <div class="home-composer-foot">
              <div class="home-composer-tags">
                <button type="button" class="home-composer-chip" data-home-quick="search://bookmarks">Bookmarks</button>
                <button type="button" class="home-composer-chip" data-home-quick="search://history">History</button>
                <button type="button" class="home-composer-chip" id="home-hero-split-btn">Split Search</button>
              </div>
              <button type="button" class="home-composer-submit" id="home-go-btn" title="Search">${icon("arrowUp")}</button>
            </div>
          </div>
          ${
            sets.showHomeSiteTiles && pills.length > 0
              ? `<div class="home-tiles-group" style="margin-top:6px">
                  <div class="home-tiles-wrap">
                    ${pills
                      .map(
                        (p) => `<button class="home-tile-pill" data-home-url="${esc(p.url)}" title="${esc(p.url)}">
                          ${renderFaviconImg(p.url, p.label, 14)}
                          <span>${esc(p.label)}</span>
                        </button>`
                      )
                      .join("")}
                  </div>
                </div>`
              : ""
          }
        </div>
        <button class="home-theme-corner" id="btn-home-theme" title="Customize Home Theme">
          <span class="home-theme-dot" style="background:${activeThemeEntry[2]}"></span>
          <span>${esc(activeThemeEntry[1])}</span>
        </button>
      `;

      const inp = el.querySelector("#home-input");
      const trigger = el.querySelector("#home-omnibox-trigger");
      trigger.addEventListener("mousedown", (e) => {
        if (e.target.closest("#home-go-btn, .home-composer-chip")) return;
        if (sets.floatingNewTabField) {
          e.preventDefault();
          openOmnibox(inp.value);
        }
      });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && inp.value.trim()) {
          post({ type: "navigate", input: inp.value, shift: e.shiftKey });
        }
      });
      el.querySelector("#home-go-btn").addEventListener("click", () => {
        if (inp.value.trim()) post({ type: "navigate", input: inp.value, shift: false });
        else openOmnibox("");
      });
      el.querySelector("#btn-home-setup-pill")?.addEventListener("click", () => {
        state.welcomeStep = 0;
        openModal("welcome");
      });
      el.querySelector("#home-hero-split-btn")?.addEventListener("click", () => {
        post({ type: "create_split" });
      });
      el.querySelectorAll("[data-home-quick]").forEach((b) =>
        b.addEventListener("click", () => post({ type: "navigate", input: b.dataset.homeQuick }))
      );
      el.querySelectorAll("[data-home-url]").forEach((b) =>
        b.addEventListener("click", () => post({ type: "navigate", input: b.dataset.homeUrl }))
      );
      el.querySelector("#btn-home-theme").addEventListener("click", () => openModal("themesdrawer"));
      return;
    }

    el.innerHTML = `
      ${buildHomeBackdropHtml(effectiveSets)}
      <div class="home-content">
        <div class="home-meta-pill">
          <span class="home-space-dot"></span>
          <span>${esc(activeSpace?.name || "Personal")} · ${greet} · ${esc(timeStr)}</span>
        </div>
        <div class="home-brand">
          <span class="home-brand-mark">${LOGOMARK_SVG}</span>
          <h1 class="home-brand-title">Search</h1>
        </div>
        <div class="home-search-pill" id="home-omnibox-trigger">
          <span class="addr-icon">${icon("search")}</span>
          <input id="home-input" class="home-search-input" placeholder="Search the web or enter a website…" value="${esc(typedDraft)}" autocomplete="off" />
          <span class="home-kbd-hint">Ctrl+L</span>
          <button type="button" class="home-go-btn" id="home-go-btn" title="Search">${icon("forward")}</button>
        </div>
        ${
          sets.showHomeSiteTiles && pills.length > 0
            ? `<div class="home-tiles-group">
                <span class="home-tiles-label">Recent</span>
                <div class="home-tiles-wrap">
                  ${pills
                    .map(
                      (p) => `<button class="home-tile-pill" data-home-url="${esc(p.url)}" title="${esc(p.url)}">
                        ${renderFaviconImg(p.url, p.label, 14)}
                        <span>${esc(p.label)}</span>
                      </button>`
                    )
                    .join("")}
                </div>
              </div>`
            : ""
        }
        ${
          sets.showHomeBookmarksGrid && bmPills.length > 0
            ? `<div class="home-tiles-group" style="opacity:0.9">
                <span class="home-tiles-label">Favorites</span>
                <div class="home-tiles-wrap">
                  ${bmPills
                    .map(
                      (b) => `<button class="home-tile-pill" data-home-url="${esc(b.url)}" title="${esc(b.url)}">
                        <span class="addr-icon">${icon("bookmark")}</span>
                        <span>${esc(b.title)}</span>
                      </button>`
                    )
                    .join("")}
                </div>
              </div>`
            : ""
        }
      </div>
      <button class="home-theme-corner" id="btn-home-theme" title="Customize Home Theme">
        <span class="home-theme-dot" style="background:${activeThemeEntry[2]}"></span>
        <span>${esc(activeThemeEntry[1])}</span>
      </button>
    `;

    const inp = el.querySelector("#home-input");
    const trigger = el.querySelector("#home-omnibox-trigger");
    trigger.addEventListener("mousedown", (e) => {
      if (e.target.closest("#home-go-btn")) return;
      if (sets.floatingNewTabField) {
        e.preventDefault();
        openOmnibox(inp.value);
      }
    });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && inp.value.trim()) {
        post({ type: "navigate", input: inp.value, shift: e.shiftKey });
      }
    });
    el.querySelector("#home-go-btn").addEventListener("click", () => {
      if (inp.value.trim()) {
        post({ type: "navigate", input: inp.value, shift: false });
      } else {
        openOmnibox("");
      }
    });
    el.querySelectorAll("[data-home-url]").forEach((b) =>
      b.addEventListener("click", () => post({ type: "navigate", input: b.dataset.homeUrl }))
    );
    el.querySelector("#btn-home-theme").addEventListener("click", () => openModal("themesdrawer"));
  }

  function renderSplitChrome(s, activeTab) {
    const splitEl = document.getElementById("split-chrome");
    const split = activeTab.splitId ? s.splits.find((sp) => sp.id === activeTab.splitId) : null;
    if (!split || split.tabIds.length < 2) {
      splitEl.classList.add("hidden");
      splitEl.innerHTML = "";
      return;
    }
    splitEl.classList.remove("hidden");
    // Preserve active inline URL/search editing inside split toolbars or blank search panes
    if (document.activeElement && document.activeElement.closest?.("#split-chrome") && document.activeElement.tagName === "INPUT") {
      return;
    }

    const sizes = split.sizes.length === split.tabIds.length ? split.sizes : split.tabIds.map(() => 1 / split.tabIds.length);
    const stageW = document.getElementById("stage-slot").clientWidth;
    const engLabel = ENGINE_LABELS[s.settings.searchEngine] || s.settings.searchEngine || "Google";

    let accX = 0;
    let html = "";
    split.tabIds.forEach((tid, idx) => {
      const w = Math.round(sizes[idx] * stageW);
      const left = accX + (idx > 0 ? 4 : 0);
      const pw = Math.max(80, w - (idx > 0 ? 4 : 0) - (idx < split.tabIds.length - 1 ? 4 : 0));
      const paneTab = s.tabs.find((t) => t.id === tid);
      const isFocused = (split.focusedTabId || activeTab.id) === tid;
      const rawUrl = paneTab?.url || "";
      const shortDisplay = rawUrl
        ? rawUrl.startsWith("search://")
          ? rawUrl.replace("search://", "")
          : (hostOf(rawUrl) || rawUrl).replace(/^www\./, "")
        : "";
      const isLoading = isLiveTabLoading(paneTab);

      html += `<div class="split-pane-frame ${isFocused ? "focused" : ""}" style="left:${left}px;width:${pw}px">
        <div class="split-pane-toolbar" data-pane-focus="${tid}">
          <button type="button" class="split-pane-nav-btn" data-pane-nav="back" data-pane-tid="${tid}" title="Back">${icon("back")}</button>
          <button type="button" class="split-pane-nav-btn" data-pane-nav="forward" data-pane-tid="${tid}" title="Forward">${icon("forward")}</button>
          <button type="button" class="split-pane-nav-btn" data-pane-nav="${isLoading ? "stop" : "reload"}" data-pane-tid="${tid}" title="${isLoading ? "Stop" : "Reload"}">${icon(isLoading ? "close" : "reload")}</button>
          <div class="split-pane-url-wrap">
            ${rawUrl ? tabGlyphHtml(paneTab) : `<span class="addr-icon">${icon("search")}</span>`}
            <input class="split-pane-url-input" data-pane-url="${tid}" data-full-url="${esc(rawUrl)}" data-short-url="${esc(shortDisplay)}" value="${esc(shortDisplay)}" placeholder="Search or enter URL…" autocomplete="off" />
          </div>
          <button type="button" class="split-pane-nav-btn" data-split-close="${tid}" title="Close Split Pane">${icon("close")}</button>
        </div>
        ${
          !rawUrl
            ? `<div class="split-empty-pane" data-split-pane="${tid}">
                <div style="font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:var(--text-muted)">Split View &middot; Pane ${idx + 1}</div>
                <div class="split-pane-search-card" data-split-search-box="${tid}">
                  <div class="split-pane-search-row">
                    <span class="addr-icon">${icon("search")}</span>
                    <input class="split-pane-input" data-split-input="${tid}" placeholder="Search ${esc(engLabel)}, enter URL, or >command…" autocomplete="off" />
                    <span class="omni-badge">${esc(engLabel)}</span>
                  </div>
                </div>
                <div class="split-pane-chips">
                  <button type="button" class="home-tile-pill" data-split-go="${tid}" data-url="https://www.google.com">Google</button>
                  <button type="button" class="home-tile-pill" data-split-go="${tid}" data-url="https://github.com">GitHub</button>
                  <button type="button" class="home-tile-pill" data-split-go="${tid}" data-url="https://www.youtube.com">YouTube</button>
                  <button type="button" class="home-tile-pill" data-split-go="${tid}" data-url="https://en.wikipedia.org">Wikipedia</button>
                </div>
              </div>`
            : ""
        }
      </div>`;

      accX += w;
      if (idx < split.tabIds.length - 1) {
        html += `<div class="split-gutter" data-gutter="${idx}" style="left:${accX - 4}px"></div>`;
      }
    });
    splitEl.innerHTML = html;

    splitEl.querySelectorAll("[data-pane-nav]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        post({ type: "pane_nav", tabId: btn.dataset.paneTid, action: btn.dataset.paneNav });
      });
    });
    splitEl.querySelectorAll("[data-pane-url]").forEach((inp) => {
      const tid = inp.dataset.paneUrl;
      inp.addEventListener("focus", () => {
        post({ type: "select_tab", tabId: tid });
        if (inp.dataset.fullUrl) inp.value = inp.dataset.fullUrl;
        inp.select();
      });
      inp.addEventListener("blur", () => {
        if (!inp.value.trim() || inp.value === inp.dataset.fullUrl) {
          inp.value = inp.dataset.shortUrl || "";
        }
      });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && inp.value.trim()) {
          e.preventDefault();
          const val = inp.value.trim();
          inp.blur();
          post({ type: "navigate", input: val, targetTabId: tid, shift: e.shiftKey });
        } else if (e.key === "Escape") {
          inp.value = inp.dataset.shortUrl || "";
          inp.blur();
        }
      });
    });
    splitEl.querySelectorAll("[data-split-close]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        post({ type: "close_split_pane", tabId: btn.dataset.splitClose });
      });
    });
    splitEl.querySelectorAll("[data-split-search-box]").forEach((box) => {
      const tid = box.dataset.splitSearchBox;
      const inp = box.querySelector("[data-split-input]");
      inp?.addEventListener("focus", () => {
        post({ type: "select_tab", tabId: tid });
      });
      box.addEventListener("mousedown", (e) => {
        if (s.settings.floatingNewTabField && !e.target.closest("button")) {
          e.preventDefault();
          openOmnibox(inp?.value || "", { targetTabId: tid });
        }
      });
      inp?.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && inp.value.trim()) {
          post({ type: "navigate", input: inp.value.trim(), targetTabId: tid, shift: e.shiftKey });
        }
      });
    });
    splitEl.querySelectorAll("[data-split-go]").forEach((btn) => {
      btn.addEventListener("click", () => {
        post({ type: "navigate", input: btn.dataset.url, targetTabId: btn.dataset.splitGo });
      });
    });

    splitEl.querySelectorAll("[data-gutter]").forEach((gut) => {
      gut.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        const gIdx = Number(gut.dataset.gutter);
        const startX = ev.clientX;
        const orig = [...sizes];
        const move = (m) => {
          const dx = (m.clientX - startX) / Math.max(200, stageW);
          const next = [...orig];
          if (orig[gIdx] + dx > 0.16 && orig[gIdx + 1] - dx > 0.16) {
            next[gIdx] = +(orig[gIdx] + dx).toFixed(4);
            next[gIdx + 1] = +(orig[gIdx + 1] - dx).toFixed(4);
            post({ type: "resize_split", splitId: split.id, sizes: next });
          }
        };
        const up = () => {
          window.removeEventListener("mousemove", move);
          window.removeEventListener("mouseup", up);
        };
        window.addEventListener("mousemove", move);
        window.addEventListener("mouseup", up);
      });
    });
  }

  function formatAiTextHtml(raw) {
    return esc(raw || "")
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }

  const AI_PROVIDER_SHORT = {
    local: "Local",
    gemini: "Gemini",
    openAi: "OpenAI",
    anthropic: "Claude",
    openRouter: "OpenRouter",
    ollama: "Ollama",
    lmStudio: "LM Studio",
  };

  function renderSidePanel(s) {
    const sp = document.getElementById("side-panel");
    const show = s.settings.showSidePanel;
    sp.classList.toggle("hidden", !show);
    if (!show) return;

    const isAi = !s.settings.sidePanelCurrentUrl || s.settings.sidePanelCurrentUrl.startsWith("ai://");
    const prov = s.settings.aiProvider || "local";
    const needsCloudKey = ["anthropic", "openAi", "gemini", "openRouter"].includes(prov);
    const hasKey = Boolean(s.aiKeysConfigured?.[prov]);

    const hdr = document.getElementById("side-panel-header");
    hdr.innerHTML = `
      <div class="row gap-6">
        <span class="addr-icon" style="color:var(--accent)">${icon(isAi ? "ai" : "panel")}</span>
        <strong style="font-size:12.5px">${isAi ? "AI Assistant" : "Side Panel"}</strong>
        ${
          isAi
            ? `<button type="button" class="ai-model-chip" id="sp-ai-model-btn" title="Switch model or API key">${esc(AI_PROVIDER_SHORT[prov] || "Local")}${needsCloudKey && !hasKey ? " · Key needed" : ""}</button>`
            : ""
        }
      </div>
      <div class="row gap-4">
        ${isAi ? `<button class="icon-btn" id="sp-ai-clear" title="Clear conversation">${icon("trash")}</button>` : ""}
        <button class="icon-btn" id="sp-close" title="Close">${icon("close")}</button>
      </div>
    `;
    hdr.querySelector("#sp-ai-model-btn")?.addEventListener("click", () => {
      state.aiConfigOpen = !state.aiConfigOpen;
      renderSidePanel(state.s);
    });
    hdr.querySelector("#sp-ai-clear")?.addEventListener("click", () => post({ type: "ai_clear" }));
    hdr.querySelector("#sp-close").onclick = () => post({ type: "close_side_panel" });

    const body = document.getElementById("side-panel-body");
    if (!isAi) {
      body.innerHTML = `<div style="font-size:12px;color:var(--text-secondary)">Showing live side page: ${esc(s.settings.sidePanelCurrentUrl)}</div>`;
      return;
    }

    const ctx = s.aiPageContext || {};
    const activeTab = s.tabs?.find((t) => t.id === s.activeTabId);

    if (!body.querySelector("#ai-prompt-input")) {
      body.innerHTML = `
        <div id="ai-sp-config" class="ai-provider-bar hidden">
          <div class="row gap-6">
            <select id="ai-sp-provider" class="select" style="flex:1;height:28px;font-size:11.5px">
              <option value="local">Local Built-in</option>
              <option value="gemini">Google Gemini</option>
              <option value="openAi">OpenAI</option>
              <option value="anthropic">Anthropic Claude</option>
              <option value="openRouter">OpenRouter</option>
              <option value="ollama">Ollama (Local)</option>
              <option value="lmStudio">LM Studio (Local)</option>
            </select>
            <button type="button" class="btn" id="ai-sp-cfg-done" style="height:28px;padding:0 9px;font-size:11px">Done</button>
          </div>
          <div id="ai-sp-key-row" class="ai-key-box hidden">
            <input id="ai-sp-key-inp" type="password" class="input" style="flex:1;height:26px;font-size:11.5px" placeholder="Paste API key…" />
            <button id="ai-sp-key-save" class="btn btn-primary" style="height:26px;padding:0 9px;font-size:11.5px">Save</button>
          </div>
        </div>
        <div class="ai-context-chip" id="ai-page-meta"></div>
        <div id="ai-inj-wrap"></div>
        <div class="ai-messages" id="ai-msg-scroll"></div>
        <div class="ai-quick-chips">
          <button type="button" class="ai-quick-chip" id="btn-ai-summarize">Summarize Page</button>
          <button type="button" class="ai-quick-chip" id="btn-ai-takeaways">Key Takeaways</button>
          <button type="button" class="ai-quick-chip" id="btn-ai-deck">Create Deck</button>
        </div>
        <div class="ai-composer-card">
          <textarea id="ai-prompt-input" rows="1" class="ai-composer-input" placeholder="Ask about this page…"></textarea>
          <button type="button" class="ai-composer-send" id="ai-send-btn" title="Send (Enter)">${icon("arrowUp")}</button>
        </div>
      `;
      body.querySelector("#ai-sp-provider").onchange = (e) =>
        post({ type: "update_settings", patch: { aiProvider: e.target.value } });
      body.querySelector("#ai-sp-cfg-done").onclick = () => {
        state.aiConfigOpen = false;
        renderSidePanel(state.s);
      };
      body.querySelector("#ai-sp-key-save").onclick = () => {
        const kInp = body.querySelector("#ai-sp-key-inp");
        if (kInp.value.trim()) {
          const curProv = body.querySelector("#ai-sp-provider").value;
          post({ type: "save_ai_key", provider: curProv, apiKey: kInp.value.trim() });
          kInp.value = "";
          state.aiConfigOpen = false;
        }
      };
      body.querySelector("#btn-ai-summarize").onclick = () => post({ type: "ai_summarize" });
      body.querySelector("#btn-ai-takeaways").onclick = () =>
        post({ type: "ai_send", prompt: "Extract 5 concise key takeaways from this page." });
      body.querySelector("#btn-ai-deck").onclick = () => {
        post({ type: "generate_deck", topic: state.s?.tabs?.find((t) => t.id === state.s?.activeTabId)?.title || "" });
        openModal("decks");
      };
      const aiInp = body.querySelector("#ai-prompt-input");
      const sendAi = () => {
        const v = aiInp.value.trim();
        if (v) {
          post({ type: "ai_send", prompt: v });
          aiInp.value = "";
          aiInp.style.height = "22px";
        }
      };
      body.querySelector("#ai-send-btn").onclick = sendAi;
      aiInp.addEventListener("input", () => {
        aiInp.style.height = "22px";
        aiInp.style.height = `${Math.min(92, aiInp.scrollHeight)}px`;
      });
      aiInp.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          sendAi();
        }
      });
    }

    const cfgEl = body.querySelector("#ai-sp-config");
    if (cfgEl) cfgEl.classList.toggle("hidden", !(state.aiConfigOpen || (needsCloudKey && !hasKey)));
    const provSel = body.querySelector("#ai-sp-provider");
    if (provSel && provSel.value !== prov) provSel.value = prov;
    const keyRow = body.querySelector("#ai-sp-key-row");
    if (keyRow) keyRow.classList.toggle("hidden", !needsCloudKey);

    const metaEl = body.querySelector("#ai-page-meta");
    if (metaEl) {
      const pageTitle = ctx.title || activeTab?.title || "Active Workspace";
      const pageUrl = ctx.url || activeTab?.url || "";
      metaEl.innerHTML = `
        ${pageUrl && !pageUrl.startsWith("search://") ? renderFaviconImg(pageUrl, pageTitle, 13) : `<span class="addr-icon">${icon("globe")}</span>`}
        <span class="ai-context-title">${esc(pageTitle)}</span>
      `;
    }
    body.querySelector("#ai-inj-wrap").innerHTML = ctx.injectionWarning
      ? `<div class="injection-warn">Page text contains instruction-like phrases. Treated strictly as untrusted data.</div>`
      : "";
    body.querySelector("#ai-send-btn").disabled = Boolean(s.aiStreaming);
    const sc = body.querySelector("#ai-msg-scroll");
    const msgs = s.aiMessages || [];
    sc.innerHTML =
      (msgs.length === 0 && !s.aiStreaming
        ? `<div class="ai-msg assistant" style="opacity:0.86">Ask anything about <strong>${esc(ctx.title || "this tab")}</strong> or pick a quick action below.</div>`
        : msgs.map((m) => `<div class="ai-msg ${m.role === "user" ? "user" : "assistant"}">${formatAiTextHtml(m.content)}</div>`).join("")) +
      (s.aiStreaming ? `<div class="ai-msg assistant">${formatAiTextHtml(s.aiStreamBuffer || "Thinking…")}</div>` : "");
    sc.scrollTop = sc.scrollHeight;
  }

  function renderFindBar() {
    const s = state.s;
    const bar = document.getElementById("find-bar");
    bar.classList.toggle("hidden", !s?.findBarOpen);
    if (!s?.findBarOpen) return;
    if (!bar.querySelector("#find-inp")) {
      bar.innerHTML = `
        <span class="addr-icon">${icon("search")}</span>
        <input id="find-inp" class="input" style="width:170px;height:26px" placeholder="Find on page…" value="${esc(s.findQuery || "")}" />
        <span id="find-stat" style="font-size:11px;color:var(--text-muted);min-width:34px;text-align:center"></span>
        <button class="icon-btn" id="find-prev" title="Previous">${icon("chevRight")}</button>
        <button class="icon-btn" id="find-next" title="Next">${icon("chevDown")}</button>
        <button class="icon-btn" id="find-x" title="Close">${icon("close")}</button>
      `;
      const fi = bar.querySelector("#find-inp");
      fi.addEventListener("input", () => post({ type: "find_in_page", query: fi.value, forward: true, reset: true }));
      fi.addEventListener("keydown", (e) => {
        if (e.key === "Enter") post({ type: "find_in_page", query: fi.value, forward: !e.shiftKey, reset: false });
        if (e.key === "Escape") post({ type: "close_find_bar" });
      });
      bar.querySelector("#find-prev").onclick = () => post({ type: "find_in_page", query: fi.value, forward: false, reset: false });
      bar.querySelector("#find-next").onclick = () => post({ type: "find_in_page", query: fi.value, forward: true, reset: false });
      bar.querySelector("#find-x").onclick = () => post({ type: "close_find_bar" });
      fi.focus();
    }
    const stat = bar.querySelector("#find-stat");
    if (stat) stat.textContent = state.findCount > 0 ? `${state.findIndex}/${state.findCount}` : "0/0";
  }

  function describeUpdateStatus(s) {
    const st = s.updateStatus || "idle";
    const rel = s.latestRelease;
    const checkedSuffix = s.updateLastChecked ? ` · Last checked ${s.updateLastChecked}` : "";
    if (st === "checking") return "Checking GitHub Releases for updates…";
    if (st === "downloading") {
      return `Downloading BrexSearch v${rel?.version || ""}…`;
    }
    if (st === "installing") return `Launching installer for v${rel?.version || ""}…`;
    if (rel) {
      const readyTag = s.updateReadyToInstall ? "Ready to install" : "Available on GitHub Releases";
      return `Update v${rel.version} · ${readyTag}${rel.build ? ` (${rel.build})` : ""}`;
    }
    if (st === "error") {
      return `Current version ${s.version} · Update check failed${s.updateError ? `: ${s.updateError}` : ""}`;
    }
    if (st === "up_to_date") {
      return `Up to date · Current version ${s.version}${checkedSuffix}`;
    }
    return `Current version ${s.version}${checkedSuffix}`;
  }

  function renderToastAndBubble(s) {
    const lb = document.getElementById("link-bubble");
    const showL = Boolean(s.hoveredLink && s.settings.showHoveredLinkBubble);
    lb.classList.toggle("hidden", !showL);
    if (showL) lb.textContent = s.hoveredLink;

    const ub = document.getElementById("update-banner");
    if (ub) {
      const rel = s.latestRelease;
      const hiddenVer = s.settings?.updateHiddenBuild;
      const showUpd = Boolean(rel && s.settings?.showUpdateReady && hiddenVer !== rel.version);
      ub.classList.toggle("hidden", !showUpd);
      if (showUpd) {
        const key = `${rel.version}|${s.updateStatus}|${Boolean(s.updateReadyToInstall)}`;
        if (ub.dataset.renderKey !== key) {
          ub.dataset.renderKey = key;
          const busy = s.updateStatus === "downloading" || s.updateStatus === "installing";
          const btnText =
            s.updateStatus === "downloading"
              ? "Downloading…"
              : s.updateReadyToInstall
              ? "Restart & Install"
              : "Update Now";
          ub.innerHTML = `
            <span class="update-banner-dot"></span>
            <span>BrexSearch <strong>v${esc(rel.version)}</strong> ${s.updateReadyToInstall ? "ready to install" : "available"}</span>
            <button type="button" class="update-banner-btn" id="upd-banner-install" ${busy ? "disabled" : ""}>${btnText}</button>
            <button type="button" class="update-banner-close" id="upd-banner-dismiss" title="Dismiss">${icon("close")}</button>
          `;
          ub.querySelector("#upd-banner-install")?.addEventListener("click", () => post({ type: "install_update" }));
          ub.querySelector("#upd-banner-dismiss")?.addEventListener("click", () => post({ type: "dismiss_update_banner" }));
        }
      }
    }

    const tb = document.getElementById("toast-banner");
    tb.classList.toggle("hidden", !s.transientToast);
    if (s.transientToast) {
      tb.textContent = s.transientToast;
      setTimeout(() => post({ type: "clear_toast" }), 3400);
    }
  }

  function renderInternalPage(s, url) {
    const el = document.getElementById("internal-view");
    const pageKey = url.toLowerCase();
    // Preserve input focus & typing inside Settings / History / Passwords across background syncs
    if (
      state.renderedInternalKey === pageKey &&
      document.activeElement &&
      el.contains(document.activeElement) &&
      ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)
    ) {
      if (pageKey.includes("history")) renderHistoryRows(s, el);
      return;
    }
    state.renderedInternalKey = pageKey;
    const savedScroll = el.scrollTop;
    const low = pageKey;
    if (low.includes("history")) renderHistoryPage(s, el);
    else if (low.includes("bookmarks")) renderBookmarksPage(s, el);
    else if (low.includes("downloads")) renderDownloadsPage(s, el);
    else if (low.includes("archive")) renderArchivePage(s, el);
    else if (low.includes("import")) renderImportingPage(s, el);
    else if (low.includes("passwords")) renderPasswordsPage(s, el);
    else if (low.includes("whatsnew") || low.includes("releasenotes")) renderWhatsNewPage(s, el);
    else renderSettingsPage(s, el);
    el.scrollTop = savedScroll;
  }

  function toggleRow(label, sub, checked, key, ic = "") {
    return `<div class="card-row">
      <div class="card-row-main">
        ${ic ? `<span class="card-leading-icon">${icon(ic)}</span>` : ""}
        <div><div class="card-label">${esc(label)}</div>${sub ? `<div class="card-sub">${esc(sub)}</div>` : ""}</div>
      </div>
      <button class="toggle ${checked ? "on" : ""}" data-toggle-key="${key}"></button>
    </div>`;
  }

  function selectRow(label, sub, val, key, options, ic = "") {
    return `<div class="card-row">
      <div class="card-row-main">
        ${ic ? `<span class="card-leading-icon">${icon(ic)}</span>` : ""}
        <div><div class="card-label">${esc(label)}</div>${sub ? `<div class="card-sub">${esc(sub)}</div>` : ""}</div>
      </div>
      <select class="select" data-select-key="${key}">
        ${options.map(([v, t]) => `<option value="${esc(v)}" ${v === val ? "selected" : ""}>${esc(t)}</option>`).join("")}
      </select>
    </div>`;
  }

  function segRow(label, sub, val, key, options, ic = "") {
    return `<div class="card-row">
      <div class="card-row-main">
        ${ic ? `<span class="card-leading-icon">${icon(ic)}</span>` : ""}
        <div><div class="card-label">${esc(label)}</div>${sub ? `<div class="card-sub">${esc(sub)}</div>` : ""}</div>
      </div>
      <div class="seg-control">
        ${options
          .map(
            ([v, t]) =>
              `<button type="button" class="seg-btn ${v === val ? "active" : ""}" data-set-key="${key}" data-set-val='${esc(JSON.stringify(v))}'>${esc(t)}</button>`
          )
          .join("")}
      </div>
    </div>`;
  }

  function sliderRow(label, sub, val, min, max, step, key, ic = "") {
    const pct = Math.round(((Number(val) - min) / Math.max(0.0001, max - min)) * 100);
    return `<div class="card-row">
      <div class="card-row-main">
        ${ic ? `<span class="card-leading-icon">${icon(ic)}</span>` : ""}
        <div><div class="card-label">${esc(label)}</div>${sub ? `<div class="card-sub">${esc(sub)}</div>` : ""}</div>
      </div>
      <input type="range" class="appearance-slider" data-range-key="${key}" min="${min}" max="${max}" step="${step}" value="${Number(val)}" style="background:linear-gradient(90deg,var(--accent) ${pct}%,var(--surface-pill-hover) ${pct}%)" />
    </div>`;
  }

  function bindSettingsHandlers(container) {
    container.querySelectorAll("[data-toggle-key]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const k = btn.dataset.toggleKey;
        const on = !btn.classList.contains("on");
        post({ type: "update_settings", patch: { [k]: on } });
      })
    );
    container.querySelectorAll("[data-select-key]").forEach((sel) =>
      sel.addEventListener("change", () => {
        const val = sel.value === "" ? null : sel.value;
        post({ type: "update_settings", patch: { [sel.dataset.selectKey]: val } });
      })
    );
    container.querySelectorAll("[data-set-key]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const val = JSON.parse(btn.dataset.setVal);
        post({ type: "update_settings", patch: { [btn.dataset.setKey]: val } });
      })
    );
    container.querySelectorAll("[data-range-key]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const min = parseFloat(inp.min || "0");
        const max = parseFloat(inp.max || "1");
        const cur = parseFloat(inp.value);
        const pct = Math.round(((cur - min) / Math.max(0.0001, max - min)) * 100);
        inp.style.background = `linear-gradient(90deg,var(--accent) ${pct}%,var(--surface-pill-hover) ${pct}%)`;
        if (inp.dataset.rangeKey === "glassGrain" && state.s?.settings?.glassEnabled) {
          document.getElementById("glass-grain").style.opacity = String(cur);
        } else if (inp.dataset.rangeKey === "glassClear" && state.s?.settings?.glassEnabled) {
          const baseOp = Number(state.s?.resolvedWash?.opacity ?? 0.94);
          document.documentElement.style.setProperty("--wash-op", String(Math.max(0.22, baseOp * (1 - cur * 0.62))));
        }
      });
      inp.addEventListener("change", () => {
        post({ type: "update_settings", patch: { [inp.dataset.rangeKey]: parseFloat(inp.value) } });
      });
    });
  }

  function renderSettingsPage(s, el) {
    const sets = s.settings;
    const cats = [
      ["general", "General", "settings"],
      ["appearance", "Appearance", "eye"],
      ["themes", "Themes", "palette"],
      ["tabs", "Tabs", "layers"],
      ["browsing", "Browsing", "globe"],
      ["spaces", "Spaces & Pins", "pin"],
      ["passwords", "Passwords", "key"],
      ["privacy", "Privacy", "shield"],
      ["shortcuts", "Shortcuts", "keyboard"],
      ["ai", "AI Assistant", "ai"],
      ["extensions", "Extensions", "puzzle"],
      ["developer", "Developer", "code"],
    ];
    const activeTabUrl = s.tabs.find((t) => t.id === s.activeTabId)?.url || "";
    if (activeTabUrl.toLowerCase().startsWith("search://settings/") && state.lastSettingsUrl !== activeTabUrl) {
      state.lastSettingsUrl = activeTabUrl;
      const sub = activeTabUrl.slice("search://settings/".length).split(/[/?#]/)[0].toLowerCase();
      if (cats.some(([id]) => id === sub)) state.settingsCat = sub;
    }

    let body = "";
    const c = state.settingsCat;
    if (c === "general") {
      body = `
        <h2 class="page-title">General</h2>
        <div class="card-group">
          <div class="card-row">
            <div><div class="card-label">Default Browser</div><div class="card-sub">${s.isDefaultBrowser ? "BrexSearch is your default browser." : "Make BrexSearch your default browser on Windows."}</div></div>
            <button class="btn ${s.isDefaultBrowser ? "" : "btn-primary"}" id="st-default-br">${s.isDefaultBrowser ? "Registered" : "Set Default…"}</button>
          </div>
          ${toggleRow("Confirm before quitting", "Warn before closing BrexSearch with open tabs.", sets.confirmBeforeQuitting, "confirmBeforeQuitting")}
          ${selectRow("Webmail client for mailto:", "", sets.webmail, "webmail", [["none", "System Default"], ["gmail", "Gmail"], ["outlook", "Outlook"], ["fastmail", "Fastmail"], ["proton", "Proton Mail"]])}
          <div class="card-row">
            <div><div class="card-label">Downloads Folder</div><div class="card-sub">${esc(sets.downloadsFolder)}</div></div>
            <button class="btn" id="st-pick-dl">Choose…</button>
          </div>
          ${toggleRow("Ask where to save each file", "", sets.askWhereToSave, "askWhereToSave")}
          ${toggleRow("Show Windows Screenshots in Downloads", "", sets.showScreenshotsInDownloads, "showScreenshotsInDownloads")}
        </div>
        <div class="card-group">
          <div class="card-row">
            <div><div class="card-label">Workspace Folder Sync</div><div class="card-sub">${esc(sets.folderSyncPath || "Sync Spaces, Pins, and Bookmarks via OneDrive / Dropbox / iCloud folder")}</div></div>
            <div class="row gap-6">
              <button class="btn" id="st-pick-sync">Choose Folder…</button>
              <button class="btn" id="st-sync-now">Sync Now</button>
            </div>
          </div>
          ${toggleRow("Enable automatic folder sync", "", sets.folderSyncEnabled, "folderSyncEnabled")}
          <div class="card-row card-row-stack">
            <div class="card-row" style="padding:0;border:none;width:100%">
              <div>
                <div class="card-label">BrexSearch Updates</div>
                <div class="card-sub">${esc(describeUpdateStatus(s))}</div>
              </div>
              <div class="row gap-6">
                ${
                  s.latestRelease
                    ? `<button class="btn btn-primary" id="st-inst-upd" ${s.updateStatus === "downloading" || s.updateStatus === "installing" ? "disabled" : ""}>${
                        s.updateStatus === "downloading"
                          ? "Downloading…"
                          : s.updateReadyToInstall
                          ? "Restart &amp; Install"
                          : "Download &amp; Install"
                      }</button>`
                    : ""
                }
                <button class="btn" id="st-chk-upd" ${s.updateStatus === "checking" || s.updateStatus === "downloading" ? "disabled" : ""}>${
                  s.updateStatus === "checking" ? "Checking…" : "Check for Updates"
                }</button>
              </div>
            </div>
            ${
              s.latestRelease?.notes
                ? `<div class="update-notes-box">${esc(s.latestRelease.notes)}</div>`
                : ""
            }
          </div>
          ${toggleRow("Automatically download updates", "Download & SHA-256 verify new GitHub Releases when available.", sets.updatesAutoInstall, "updatesAutoInstall")}
          ${toggleRow("Show update notification banner", "Show a banner inside BrexSearch when a new version is ready.", sets.showUpdateReady, "showUpdateReady")}
          <div class="card-row">
            <div><div class="card-label">Setup &amp; Interactive Tutorial</div><div class="card-sub">Walk through theme, glass popup, Space profiles, Shield, and shortcuts step by step.</div></div>
            <button class="btn btn-primary" id="st-run-welcome">Open Setup Wizard</button>
          </div>
        </div>`;
    } else if (c === "appearance") {
      const tabLayoutThumb = (id, label, inner) => `
        <button type="button" class="layout-choice ${sets.tabsLayout === id ? "selected" : ""}" data-set-key="tabsLayout" data-set-val='${JSON.stringify(id)}'>
          <div class="layout-thumb">${inner}</div>
          <span>${label}</span>
        </button>`;
      const pageCardThumb = (val, label, inner) => `
        <button type="button" class="layout-choice ${Boolean(sets.pageAsCard) === val ? "selected" : ""}" data-set-key="pageAsCard" data-set-val='${JSON.stringify(val)}'>
          <div class="layout-thumb">${inner}</div>
          <span>${label}</span>
        </button>`;
      body = `
        <h2 class="page-title">Appearance</h2>
        <div class="settings-group-header">${icon("layers")}<span>WINDOW</span></div>
        <div class="card-group">
          <div class="card-row card-row-stack">
            <div class="card-row-head">
              <span class="card-leading-icon">${icon("split")}</span>
              <div>
                <div class="card-label">Tabs</div>
                <div class="card-sub">Across the top of the window, down a side as a column, or as icons only</div>
              </div>
            </div>
            <div class="layout-picker-grid">
              ${tabLayoutThumb("top", "Top", '<span class="lt-bar-top"></span><span class="lt-page-below"></span>')}
              ${tabLayoutThumb("left", "Left", '<span class="lt-col-left"></span><span class="lt-page-card"></span>')}
              ${tabLayoutThumb("right", "Right", '<span class="lt-col-right"></span><span class="lt-page-card" style="left:6px;right:25px"></span>')}
              ${tabLayoutThumb("icons", "Icons only", '<span class="lt-col-icons"></span><span class="lt-page-icons"></span>')}
            </div>
          </div>
          ${toggleRow("Hide the column until the pointer reaches the edge", "The page takes the whole window; Ctrl+S keeps the tabs out", sets.sidebarHidesUntilEdge, "sidebarHidesUntilEdge", "fold")}
          ${toggleRow("Slide the column in and out", "A gentler slide when Ctrl+S or the window's edge brings the column out or puts it away", sets.slideColumn, "slideColumn", "split")}
          ${toggleRow("Ctrl+S makes the column icons only", "The tabs stay in sight as a narrow column of icons; Ctrl+S again brings the titles back", sets.foldToIconsOnly, "foldToIconsOnly", "layers")}
          <div class="card-row card-row-stack">
            <div class="card-row-head">
              <span class="card-leading-icon">${icon("max")}</span>
              <div>
                <div class="card-label">The page as a card</div>
                <div class="card-sub">A little room around the page, with rounded corners</div>
              </div>
            </div>
            <div class="layout-picker-grid">
              ${pageCardThumb(true, "As a card", '<span class="lt-col-left"></span><span class="lt-page-card"></span>')}
              ${pageCardThumb(false, "Edge to edge", '<span class="lt-col-left"></span><span class="lt-page-edge"></span>')}
            </div>
          </div>
          ${toggleRow("Always show the address bar", "The page's full address, to type in", sets.alwaysShowAddressBar, "alwaysShowAddressBar", "link")}
          ${toggleRow("Glass", "What is behind the window shows through the tabs and the frame, blurred", sets.glassEnabled, "glassEnabled", "eye")}
          ${segRow("Glass style", "Frosted, or Windows Acrylic Liquid Glass", sets.glassStyle || "frosted", "glassStyle", [["frosted", "Frosted"], ["liquid", "Liquid"]], "palette")}
          ${sliderRow("Transparency", "From the space's colour on the glass to clear glass", sets.glassClear ?? 0.35, 0, 1, 0.02, "glassClear", "moon")}
          ${sliderRow("Grain", "A still noise over the glass", sets.glassGrain ?? 0.06, 0, 0.22, 0.01, "glassGrain", "reader")}
        </div>

        <div class="settings-group-header">${icon("reader")}<span>TABS</span></div>
        <div class="card-group">
          ${toggleRow("Liquid Glass tab", "The tab you're on under a pane of Liquid Glass that glides, stretches and settles", sets.liquidGlassTab, "liquidGlassTab", "palette")}
          ${segRow("Tabs show", "Beside the title, and on a pinned square", sets.tabGlyph || "icons", "tabGlyph", [["letters", "Letters"], ["icons", "Site icons"]], "globe")}
          ${toggleRow("High contrast text", "Tab titles in black or white, instead of soft grey", sets.highContrastTabText, "highContrastTabText", "eye")}
          ${toggleRow("Show how far you've read", "The tab you're on fills with grey as you scroll down", sets.showReadingProgress, "showReadingProgress", "reader")}
          ${toggleRow("Tabs give when pressed", "A tab sinks a little under the pointer, as in Arc", sets.tabsGiveOnPress, "tabsGiveOnPress", "check")}
          ${toggleRow("Show the bookmarks bar", "Your bookmarks in a row above the page", sets.showBookmarksBar, "showBookmarksBar", "bookmark")}
          ${toggleRow("Sidebar footer Home & Bookmarks", "Frosted glass sidebar with quick Home & Bookmarks buttons in the bottom-left corner", sets.sidebarFooterHomeBookmarks, "sidebarFooterHomeBookmarks", "home")}
          ${toggleRow("New Tab opens glass Search popup", "Clicking + New Tab or pressing Ctrl+T opens the floating glass Omnibox directly", sets.newTabOpensOmnibox, "newTabOpensOmnibox", "search")}
          ${toggleRow("Split Screen opens Search prompt", "Opening a new split pane shows a Search box ready for your second site", sets.splitOpensSearch, "splitOpensSearch", "split")}
        </div>

        <div class="settings-group-header">${icon("settings")}<span>THEME & EXTRAS</span></div>
        <div class="card-group">
          ${segRow("Window Look", "Match Windows or choose Dark / Light", sets.look || "system", "look", [["system", "System"], ["dark", "Dark"], ["light", "Light"]], "moon")}
          ${toggleRow("Compact tab strip", "", sets.compactTabStrip, "compactTabStrip", "layers")}
          ${toggleRow("Roomy tabs", "", sets.roomyTabs, "roomyTabs", "layers")}
          ${toggleRow("Reduce animations", "Make transitions immediate across the interface.", sets.reduceAnimations, "reduceAnimations", "eye")}
          ${toggleRow("Darken light websites (Dusk)", "", sets.darkenLightPages, "darkenLightPages", "moon")}
          <div class="card-row">
            <div><div class="card-label">Arc Setup Preset</div><div class="card-sub">Configure sidebar left, pinned rows, peek, auto-archive, and floating video in one click.</div></div>
            <div class="row gap-6">
              ${s.arcPresetActive ? `<button class="btn" id="st-undo-arc">Undo Arc Setup</button>` : `<button class="btn btn-primary" id="st-arc-preset">Try Arc Setup</button>`}
            </div>
          </div>
        </div>`;
    } else if (c === "themes") {
      body = `
        <h2 class="page-title">New Tab Themes</h2>
        <div class="card-group">
          ${selectRow("Ambient Backdrop", "", sets.homeTheme, "homeTheme", HOME_THEMES.map(([id, label]) => [id, label]))}
          ${selectRow("Gradient Preset", "", sets.homeGradientPreset, "homeGradientPreset", HOME_GRADIENTS.map(([id, label]) => [id, label]))}
          ${toggleRow("Show Recent Site Pills on New Tab", "", sets.showHomeSiteTiles, "showHomeSiteTiles")}
          ${toggleRow("Show Bookmarks Tiles on New Tab", "", sets.showHomeBookmarksGrid, "showHomeBookmarksGrid")}
        </div>`;
    } else if (c === "tabs") {
      body = `
        <h2 class="page-title">Tabs & Lifecycle</h2>
        <div class="card-group">
          ${selectRow("New tabs open", "", sets.newTabPlace, "newTabPlace", [["end", "At End of List"], ["afterCurrent", "After Current Tab"], ["top", "At Top of List"]])}
          ${selectRow("Sleep idle tabs pace", "", sets.sleepPace, "sleepPace", [["never", "Never"], ["later", "Later (2h)"], ["normal", "Normal (30m / 15m battery)"], ["sooner", "Sooner (10m)"]])}
          ${selectRow("Auto-archive unused tabs after", "Archived tabs remain searchable for 30 days.", sets.autoCloseTabsAfter, "autoCloseTabsAfter", [["never", "Never"], ["halfDay", "12 Hours"], ["day", "24 Hours"], ["week", "7 Days"], ["month", "30 Days"]])}
          ${toggleRow("Sleep idle tabs automatically", "", sets.sleepIdleTabs, "sleepIdleTabs")}
          ${toggleRow("Dim sleeping tabs in sidebar", "", sets.dimSleepingTabs, "dimSleepingTabs")}
          ${toggleRow("Open DevTools/sized popups in Little Window", "", sets.openSizedPopupsInSmallWindows, "openSizedPopupsInSmallWindows")}
          ${toggleRow("Show Ctrl+1..8 numbers on tabs", "", sets.showTabShortcutNumbers, "showTabShortcutNumbers")}
          ${toggleRow("Double-click tab to rename", "", sets.doubleClickToRename, "doubleClickToRename")}
        </div>`;
    } else if (c === "browsing") {
      body = `
        <h2 class="page-title">Browsing & Search</h2>
        <div class="card-group">
          ${selectRow("Default Search Engine", "", sets.searchEngine, "searchEngine", [["google", "Google"], ["duckDuckGo", "DuckDuckGo"], ["bing", "Bing"], ["ecosia", "Ecosia"], ["startpage", "Startpage"], ["kagi", "Kagi"], ["brave", "Brave Search"], ["qwant", "Qwant"]])}
          ${toggleRow("Live engine auto-suggestions", "", sets.engineSuggests, "engineSuggests")}
          ${toggleRow("Auto-render Markdown files (.md)", "", sets.readSiteMarkdown, "readSiteMarkdown")}
          ${toggleRow("Peek links on Shift+Click", "", sets.peekLinks, "peekLinks")}
          ${toggleRow("Alt+Click opens in Split View", "", sets.altClickOpensSplit, "altClickOpensSplit")}
          ${toggleRow("Space & Arrows control videos", "", sets.spaceAndArrowsControlVideos, "spaceAndArrowsControlVideos")}
          ${toggleRow("Middle-click auto-scroll", "", sets.middleClickAutoScroll, "middleClickAutoScroll")}
          ${toggleRow("Show hovered link URL pill", "", sets.showHoveredLinkBubble, "showHoveredLinkBubble")}
        </div>
        <h3 style="margin:12px 0 8px">Custom Site Search Keywords</h3>
        <div class="card-group">
          ${(s.keywords || [])
            .map((k) => `<div class="card-row"><div><strong>${esc(k.keyword)}</strong><div class="card-sub">${esc(k.template)}</div></div><button class="btn btn-danger" data-rm-kw="${k.id}">Remove</button></div>`)
            .join("")}
          <div class="card-row">
            <input id="kw-key" class="input" style="width:110px" placeholder="Keyword (e.g. rs)" />
            <input id="kw-tpl" class="input" style="flex:1" placeholder="https://docs.rs/releases/search?query=%s" />
            <button class="btn btn-primary" id="kw-add">Add</button>
          </div>
        </div>`;
    } else if (c === "spaces") {
      body = `
        <h2 class="page-title">Spaces & Pins</h2>
        <div class="card-group">
          ${toggleRow("Enable Spaces", "", sets.spacesEnabled, "spacesEnabled")}
          ${toggleRow("Ctrl+1..8 switches Spaces", "", sets.commandNumbersSwitchSpaces, "commandNumbersSwitchSpaces")}
          ${toggleRow("Display Pins as rows", "", sets.pinsAsRows, "pinsAsRows")}
          ${toggleRow("Route specific sites to Spaces automatically", "", sets.sendLinksToSpaceEnabled, "sendLinksToSpaceEnabled")}
          <div class="card-row">
            <div><div class="card-label">Link Rules (Air Traffic Control)</div><div class="card-sub">${(sets.spaceLinkRoutes || []).length} routing rules configured across Spaces</div></div>
            <button class="btn btn-primary" id="st-open-link-rules">Manage Rules…</button>
          </div>
        </div>
        <div class="card-group">
          <div class="card-row"><strong>Add Live RSS Feed Folder</strong><button class="btn btn-primary" id="st-add-rss">Add Feed…</button></div>
          ${s.spaces
            .map((sp) => `<div class="card-row">
              <div class="row gap-8"><span class="space-dot" style="background:${esc(sp.colourHex)}"></span><div><strong>${esc(sp.name)}</strong><div class="card-sub">${sp.sharesSignIns ? "Shared sign-ins" : "Isolated cookie profile"}</div></div></div>
              <button class="btn" data-edit-space="${sp.id}">Customize</button>
            </div>`)
            .join("")}
        </div>`;
    } else if (c === "passwords") {
      body = `
        <h2 class="page-title">Passwords & Autofill</h2>
        <div class="card-group">
          ${toggleRow("Offer to save passwords (DPAPI encrypted)", "", sets.offerToSavePasswords, "offerToSavePasswords")}
          ${toggleRow("Autofill saved sign-ins", "", sets.fillSignIns, "fillSignIns")}
          ${toggleRow(`Require Windows Hello before revealing (${s.isWindowsHelloAvailable ? "Available" : "PIN/Fallback"})`, "", sets.askWindowsHelloBeforeFilling, "askWindowsHelloBeforeFilling")}
          ${toggleRow("Autofill contact card", "", sets.fillContactDetails, "fillContactDetails")}
          <div class="card-row">
            <div><div class="card-label">Saved Passwords Vault</div><div class="card-sub">${(s.credentialsSummary || []).length} stored accounts</div></div>
            <button class="btn btn-primary" id="st-open-pw">Open Passwords Manager</button>
          </div>
        </div>`;
    } else if (c === "privacy") {
      body = `
        <h2 class="page-title">Privacy & Shield</h2>
        <div class="card-group">
          ${toggleRow("Shield Ad & Tracker Blocker", "Blocks ad networks and YouTube ad telemetry.", sets.shieldEnabled, "shieldEnabled")}
          ${toggleRow("Strip click-tracking URL parameters", "Removes fbclid, gclid, msclkid, igshid, etc.", sets.removeClickTrackers, "removeClickTrackers")}
          ${toggleRow("Send Global Privacy Control (Sec-GPC: 1)", "", sets.sendGlobalPrivacyControl, "sendGlobalPrivacyControl")}
          ${toggleRow("Try HTTPS-First on public websites", "", sets.tryHttpsFirst, "tryHttpsFirst")}
          ${toggleRow("Allow sites to ask for notification permission", "", sets.allowSitesToAskNotifications, "allowSitesToAskNotifications")}
          <div class="card-row">
            <div><div class="card-label">Proxy Mode</div><div class="card-sub">Takes effect on next launch for WebView2 network traffic.</div></div>
            <select class="select" id="st-proxy-mode">
              <option value="system" ${(sets.proxy?.mode || "system") === "system" ? "selected" : ""}>Windows System Proxy</option>
              <option value="http" ${sets.proxy?.mode === "http" ? "selected" : ""}>HTTP Proxy</option>
              <option value="socks5" ${sets.proxy?.mode === "socks5" ? "selected" : ""}>SOCKS5 Proxy</option>
            </select>
          </div>
          ${sets.proxy?.mode && sets.proxy.mode !== "system" ? `<div class="card-row">
            <input id="st-proxy-host" class="input" style="flex:1" placeholder="Host (e.g. 127.0.0.1)" value="${esc(sets.proxy?.host || "")}" />
            <input id="st-proxy-port" class="input" style="width:90px" type="number" placeholder="Port" value="${esc(sets.proxy?.port || 8080)}" />
            <button class="btn btn-primary" id="st-proxy-save">Apply</button>
          </div>` : ""}
        </div>`;
    } else if (c === "shortcuts") {
      body = `
        <h2 class="page-title">Keyboard Shortcuts</h2>
        <div class="card-group">
          ${(s.commands || [])
            .map((cmd) => `<div class="card-row">
              <div><div class="card-label">${esc(cmd.title)}</div><div class="card-sub">${esc(cmd.section)}</div></div>
              <input class="input" style="width:150px;text-align:center" data-sc-cmd="${esc(cmd.id)}" value="${esc(cmd.effectiveShortcut)}" placeholder="None" />
            </div>`)
            .join("")}
        </div>`;
    } else if (c === "ai") {
      body = `
        <h2 class="page-title">AI Assistant</h2>
        <div class="card-group">
          ${toggleRow("Enable AI Assistant", "", sets.aiEnabled, "aiEnabled")}
          ${selectRow("Active AI Provider", "", sets.aiProvider, "aiProvider", [
            ["local", "Local Loopback"], ["anthropic", "Anthropic Claude"], ["openAi", "OpenAI"],
            ["gemini", "Google Gemini"], ["openRouter", "OpenRouter"], ["ollama", "Ollama (127.0.0.1:11434)"], ["lmStudio", "LM Studio (127.0.0.1:1234)"],
          ])}
          <div class="card-row">
            <div>
              <div class="card-label">API Key for ${esc(sets.aiProvider)}</div>
              <div class="card-sub" style="${s.aiKeysConfigured?.[sets.aiProvider] ? "color:#34D399;font-weight:600" : ""}">
                ${s.aiKeysConfigured?.[sets.aiProvider] ? "✓ Saved encrypted in DPAPI vault" : "Not configured"}
              </div>
            </div>
            <div class="row gap-6">
              <input id="ai-key-inp" type="password" class="input" style="width:210px" placeholder="${s.aiKeysConfigured?.[sets.aiProvider] ? "•••••••• (saved)" : "Paste API key…"}" />
              <button class="btn btn-primary" id="ai-key-save">Save Key</button>
              ${s.aiKeysConfigured?.[sets.aiProvider] ? `<button class="btn" id="ai-key-clear">Clear</button>` : ""}
            </div>
          </div>
        </div>`;
    } else if (c === "extensions") {
      body = `
        <h2 class="page-title">Extensions</h2>
        <div class="card-group">
          <div class="card-row">
            <input id="ext-store-inp" class="input" style="flex:1" placeholder="Chrome Web Store URL or 32-char extension ID…" />
            <button class="btn btn-primary" id="ext-install-btn">Install</button>
            <button class="btn" id="ext-unpacked-btn">Load Unpacked…</button>
          </div>
          ${(s.extensions || []).length === 0
            ? `<div class="card-row"><span class="card-sub">No extensions installed yet.</span></div>`
            : (s.extensions || [])
                .map(
                  (ext) => `<div class="card-row">
                  <div><strong>${esc(ext.name)}</strong> <span class="card-sub">v${esc(ext.version)}</span><div class="card-sub">${esc(ext.description)}</div></div>
                  <div class="row gap-8">
                    <button class="toggle ${ext.enabled ? "on" : ""}" data-ext-tog="${esc(ext.id)}"></button>
                    <button class="btn btn-danger" data-ext-rm="${esc(ext.id)}">Remove</button>
                  </div>
                </div>`
                )
                .join("")}
        </div>`;
    } else if (c === "developer") {
      body = `
        <h2 class="page-title">Developer & Coding Agents</h2>
        <div class="card-group">
          ${toggleRow("Enable Named-Pipe Coding Agents Bridge", "Allows Authenticode-verified external tools to inspect/drive agent tabs.", sets.codingAgentsEnabled, "codingAgentsEnabled")}
          ${toggleRow("Localhost Developer Mode", "Disables cache / shows DevBar on local dev hosts.", sets.developerModeLocalSites, "developerModeLocalSites")}
          ${toggleRow("Enable per-site custom CSS Styles", "", sets.enableSiteStyles, "enableSiteStyles")}
        </div>
        <h3 style="margin:12px 0 8px">Trusted Agents</h3>
        <div class="card-group">
          ${(s.trustedAgents || []).length === 0
            ? `<div class="card-row"><span class="card-sub">No remembered agents.</span></div>`
            : (s.trustedAgents || [])
                .map((ag) => `<div class="card-row"><div><strong>${esc(ag.clientName)}</strong><div class="card-sub">${esc(ag.executablePath)}</div></div><button class="btn btn-danger" data-revoke-agent="${esc(ag.executablePath)}">Revoke</button></div>`)
                .join("")}
        </div>`;
    }

    el.innerHTML = `
      <div class="settings-shell">
        <nav class="settings-nav">
          ${cats.map(([id, title, ic]) => `<button class="settings-nav-btn ${state.settingsCat === id ? "active" : ""}" data-scat="${id}">${icon(ic)}<span>${title}</span></button>`).join("")}
        </nav>
        <div>${body}</div>
      </div>`;

    el.querySelectorAll("[data-scat]").forEach((b) =>
      b.addEventListener("click", () => {
        state.settingsCat = b.dataset.scat;
        renderSettingsPage(s, el);
      })
    );
    bindSettingsHandlers(el);

    el.querySelector("#st-default-br")?.addEventListener("click", () => post({ type: "set_default_browser" }));
    el.querySelector("#st-proxy-mode")?.addEventListener("change", (e) => {
      post({ type: "update_settings", patch: { proxy: { ...(sets.proxy || {}), mode: e.target.value, host: sets.proxy?.host || "", port: sets.proxy?.port || 8080, bypassLocal: true } } });
    });
    el.querySelector("#st-proxy-save")?.addEventListener("click", () => {
      const host = el.querySelector("#st-proxy-host")?.value?.trim() || "";
      const port = Number(el.querySelector("#st-proxy-port")?.value || 8080);
      post({ type: "update_settings", patch: { proxy: { ...(sets.proxy || {}), mode: sets.proxy?.mode || "http", host, port, bypassLocal: true } } });
    });
    el.querySelector("#st-pick-dl")?.addEventListener("click", () => post({ type: "choose_downloads_folder" }));
    el.querySelector("#st-pick-sync")?.addEventListener("click", () => post({ type: "choose_sync_folder" }));
    el.querySelector("#st-sync-now")?.addEventListener("click", () => post({ type: "sync_now" }));
    el.querySelector("#st-chk-upd")?.addEventListener("click", () => post({ type: "check_updates" }));
    el.querySelector("#st-inst-upd")?.addEventListener("click", () => post({ type: "install_update" }));
    el.querySelector("#st-run-welcome")?.addEventListener("click", () => {
      state.welcomeStep = 0;
      openModal("welcome");
    });
    el.querySelector("#st-arc-preset")?.addEventListener("click", () => post({ type: "apply_arc_preset" }));
    el.querySelector("#st-undo-arc")?.addEventListener("click", () => post({ type: "undo_arc_preset" }));
    el.querySelector("#st-open-pw")?.addEventListener("click", () => post({ type: "navigate", input: "search://passwords" }));
    el.querySelector("#st-add-rss")?.addEventListener("click", () => {
      openPromptModal({
        title: "Add Live RSS / Atom Folder",
        submitLabel: "Add Folder",
        fields: [
          { id: "name", label: "Folder Name", value: "Live Folder", placeholder: "Tech News" },
          { id: "feedUrl", label: "Feed or Site URL", value: "", placeholder: "https://hnrss.org/frontpage" },
        ],
        onSubmit: ({ name, feedUrl }) => {
          if (feedUrl) post({ type: "add_live_folder", name: name || "Live Folder", feedUrl });
        },
      });
    });
    el.querySelector("#st-open-link-rules")?.addEventListener("click", () => openModal("linkrules"));
    el.querySelectorAll("[data-edit-space]").forEach((b) =>
      b.addEventListener("click", () => {
        state.spacePickerId = b.dataset.editSpace;
        openModal("spacepicker");
      })
    );
    el.querySelector("#kw-add")?.addEventListener("click", () => {
      const k = el.querySelector("#kw-key").value;
      const t = el.querySelector("#kw-tpl").value;
      if (k && t) post({ type: "add_keyword", keyword: k, template: t });
    });
    el.querySelectorAll("[data-rm-kw]").forEach((b) =>
      b.addEventListener("click", () => post({ type: "remove_keyword", id: b.dataset.rmKw }))
    );
    el.querySelectorAll("[data-sc-cmd]").forEach((i) =>
      i.addEventListener("change", () => post({ type: "set_shortcut", commandId: i.dataset.scCmd, shortcut: i.value }))
    );
    el.querySelector("#ai-key-save")?.addEventListener("click", () => {
      const k = el.querySelector("#ai-key-inp").value.trim();
      if (k) {
        post({ type: "save_ai_key", provider: sets.aiProvider, apiKey: k });
        el.querySelector("#ai-key-inp").value = "";
      }
    });
    el.querySelector("#ai-key-clear")?.addEventListener("click", () => {
      post({ type: "remove_ai_key", provider: sets.aiProvider });
    });
    el.querySelector("#ext-install-btn")?.addEventListener("click", () => {
      const u = el.querySelector("#ext-store-inp").value;
      if (u) post({ type: "install_extension_store", urlOrId: u });
    });
    el.querySelector("#ext-unpacked-btn")?.addEventListener("click", () => post({ type: "load_unpacked_extension" }));
    el.querySelectorAll("[data-ext-tog]").forEach((b) =>
      b.addEventListener("click", () => post({ type: "toggle_extension", id: b.dataset.extTog }))
    );
    el.querySelectorAll("[data-ext-rm]").forEach((b) =>
      b.addEventListener("click", () => post({ type: "remove_extension", id: b.dataset.extRm }))
    );
    el.querySelectorAll("[data-revoke-agent]").forEach((b) =>
      b.addEventListener("click", () => post({ type: "revoke_agent", executablePath: b.dataset.revokeAgent }))
    );
  }

  function renderHistoryRows(s, el) {
    const wrap = el.querySelector("#hist-list-wrap");
    if (!wrap) return;
    const q = state.historyQuery.toLowerCase();
    const list = (s.history || []).filter(
      (h) => !q || h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)
    );
    wrap.innerHTML =
      list
        .slice(0, 120)
        .map(
          (h) => `<div class="card-row">
          <div style="min-width:0;flex:1;cursor:pointer" data-h-url="${esc(h.url)}">
            <div class="card-label" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(h.title || h.url)}</div>
            <div class="card-sub" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(h.url)} · ${h.count} visits</div>
          </div>
          <button class="icon-btn" data-h-del="${esc(h.key)}">${icon("trash")}</button>
        </div>`
        )
        .join("") || `<div class="card-row"><span class="card-sub">No matching browsing history.</span></div>`;
    wrap.querySelectorAll("[data-h-url]").forEach((r) => (r.onclick = () => post({ type: "navigate", input: r.dataset.hUrl })));
    wrap.querySelectorAll("[data-h-del]").forEach((b) => (b.onclick = () => post({ type: "history_delete", key: b.dataset.hDel })));
  }

  function renderHistoryPage(s, el) {
    if (!el.querySelector("#hist-q")) {
      el.innerHTML = `<div style="max-width:860px;margin:0 auto">
        <div class="row" style="justify-content:space-between;margin-bottom:16px">
          <h2 class="page-title" style="margin:0">History</h2>
          <div class="row gap-8">
            <input id="hist-q" class="input" placeholder="Search history…" value="${esc(state.historyQuery)}" />
            <button class="btn btn-danger" id="hist-clr">Clear History</button>
          </div>
        </div>
        <div class="card-group" id="hist-list-wrap"></div>
      </div>`;
      el.querySelector("#hist-q").addEventListener("input", (e) => {
        state.historyQuery = e.target.value;
        renderHistoryRows(state.s || s, el);
      });
      el.querySelector("#hist-clr").onclick = () => post({ type: "history_clear" });
    }
    renderHistoryRows(s, el);
  }

  function renderBookmarksPage(s, el) {
    const flat = [];
    const walk = (n, depth = 0) => {
      (n.children || []).forEach((c) => {
        flat.push({ node: c, depth });
        if (!c.url) walk(c, depth + 1);
      });
    };
    walk(s.bookmarks || { children: [] });
    el.innerHTML = `<div style="max-width:860px;margin:0 auto">
      <div class="row" style="justify-content:space-between;margin-bottom:16px">
        <h2 class="page-title" style="margin:0">Bookmarks</h2>
        <div class="row gap-8">
          <button class="btn" id="bm-new-folder">New Folder</button>
          <button class="btn" id="bm-export">Export HTML…</button>
        </div>
      </div>
      <div class="card-group">
        ${flat.map(({ node, depth }) => `<div class="card-row" style="padding-left:${16 + depth * 22}px">
          <div class="row gap-8" style="min-width:0;flex:1;cursor:pointer" ${node.url ? `data-bm-nav="${esc(node.url)}"` : ""}>
            <span class="addr-icon">${icon(node.url ? "bookmark" : "folder")}</span>
            <span class="card-label">${esc(node.title)}</span>
            ${node.url ? `<span class="card-sub" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(node.url)}</span>` : ""}
          </div>
          <button class="icon-btn" data-bm-del="${node.id}">${icon("trash")}</button>
        </div>`).join("") || `<div class="card-row"><span class="card-sub">No bookmarks yet.</span></div>`}
      </div>
    </div>`;
    el.querySelector("#bm-new-folder").onclick = () => {
      openPromptModal({
        title: "New Bookmark Folder",
        submitLabel: "Create Folder",
        fields: [{ id: "title", label: "Folder Name", value: "Reading", placeholder: "Folder name…" }],
        onSubmit: ({ title }) => {
          if (title) post({ type: "bookmark_add_folder", title });
        },
      });
    };
    el.querySelector("#bm-export").onclick = () => post({ type: "export_bookmarks" });
    el.querySelectorAll("[data-bm-nav]").forEach((r) => r.onclick = () => post({ type: "navigate", input: r.dataset.bmNav }));
    el.querySelectorAll("[data-bm-del]").forEach((b) => b.onclick = () => post({ type: "bookmark_delete", id: b.dataset.bmDel }));
  }

  function renderDownloadsPage(s, el) {
    el.innerHTML = `<div style="max-width:860px;margin:0 auto">
      <div class="row" style="justify-content:space-between;margin-bottom:16px">
        <h2 class="page-title" style="margin:0">Downloads</h2>
        <button class="btn" id="dl-clear">Clear Finished</button>
      </div>
      <div class="card-group">
        ${(s.downloads || []).map((d) => `<div class="card-row">
          <div style="min-width:0;flex:1">
            <div class="card-label">${esc(d.fileName)}</div>
            <div class="card-sub">${esc(d.state)} · ${(d.completedBytes / 1024).toFixed(0)} KB ${d.totalBytes ? `/ ${(d.totalBytes / 1024).toFixed(0)} KB` : ""}${d.errorDescription ? ` · ${esc(d.errorDescription)}` : ""}</div>
            ${arcProgressBarHtml(d.completedBytes, d.totalBytes, d.state)}
          </div>
          <div class="row gap-6">
            <button class="btn" data-dl-open="${d.id}">Open</button>
            <button class="btn" data-dl-rev="${d.id}">Show in Folder</button>
          </div>
        </div>`).join("") || `<div class="card-row"><span class="card-sub">No downloads yet.</span></div>`}
      </div>
    </div>`;
    el.querySelector("#dl-clear").onclick = () => post({ type: "download_clear" });
    el.querySelectorAll("[data-dl-open]").forEach((b) => b.onclick = () => post({ type: "download_open", id: b.dataset.dlOpen }));
    el.querySelectorAll("[data-dl-rev]").forEach((b) => b.onclick = () => post({ type: "download_reveal", id: b.dataset.dlRev }));
  }

  function renderArchivePage(s, el) {
    el.innerHTML = `<div style="max-width:860px;margin:0 auto">
      <h2 class="page-title">Archived Tabs (30-Day Rolling Vault)</h2>
      <div class="card-group">
        ${(s.archive || []).map((a) => `<div class="card-row">
          <div style="min-width:0;flex:1"><div class="card-label">${esc(a.title)}</div><div class="card-sub">${esc(a.url)}</div></div>
          <button class="btn btn-primary" data-arch-res="${a.id}">Restore Tab</button>
        </div>`).join("") || `<div class="card-row"><span class="card-sub">No archived tabs yet.</span></div>`}
      </div>
    </div>`;
    el.querySelectorAll("[data-arch-res]").forEach((b) => b.onclick = () => post({ type: "restore_archive_tab", id: b.dataset.archRes }));
  }

  function renderImportingPage(s, el) {
    const browsers = s.detectedBrowsers || [];
    if (!state.selectedImportBrowser && browsers.length) {
      state.selectedImportBrowser = browsers[0].name;
      state.selectedImportProfile = browsers[0].profiles[0]?.id || null;
      if (state.selectedImportProfile) {
        post({ type: "import_preview", browserName: state.selectedImportBrowser, profileId: state.selectedImportProfile });
      }
    }
    const selB = browsers.find((b) => b.name === state.selectedImportBrowser);
    const pv = s.importPreview;
    el.innerHTML = `<div style="max-width:860px;margin:0 auto">
      <h2 class="page-title">Bring Things Over</h2>
      <div class="card-group">
        ${browsers.length === 0
          ? `<div class="card-row"><span class="card-sub">No external browser profiles detected automatically. Use File Import below.</span></div>`
          : `<div class="card-row">
              <div><div class="card-label">Source Browser</div></div>
              <div class="row gap-8">
                <select id="imp-browser" class="select">
                  ${browsers.map((b) => `<option value="${esc(b.name)}" ${b.name === state.selectedImportBrowser ? "selected" : ""}>${esc(b.name)}</option>`).join("")}
                </select>
                <select id="imp-profile" class="select">
                  ${(selB?.profiles || []).map((p) => `<option value="${esc(p.id)}" ${p.id === state.selectedImportProfile ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
                </select>
              </div>
            </div>
            <div class="card-row">
              <div class="card-sub">${pv ? `Found ${pv.bookmarks} bookmarks, ${pv.history} history entries, ${pv.passwords} passwords, ${pv.spaces} spaces.` : "Calculating preview…"}</div>
              <button class="btn btn-primary" id="imp-go">Import All</button>
            </div>
            <div class="card-row">
              <div>
                <div class="card-label">Decrypt saved passwords</div>
                <div class="card-sub">Off by default. Reads Chromium "Login Data" via DPAPI/AES-GCM; some AV heuristics flag this. Prefer importing a password CSV instead.</div>
              </div>
              <label class="row gap-6" style="cursor:pointer">
                <input type="checkbox" id="imp-pw" ${state.importPasswords ? "checked" : ""} />
                <span class="card-sub">Include passwords</span>
              </label>
            </div>`}
      </div>
      <div class="card-group">
        <div class="card-row">
          <div><div class="card-label">Import from Export File</div><div class="card-sub">Supports HTML bookmarks, Password CSV, Arc Spaces JSON/ZIP, Firefox .jsonlz4</div></div>
          <button class="btn" id="imp-file">Choose File…</button>
        </div>
        <div class="card-row">
          <div><div class="card-label">Export Spaces & Bookmarks</div><div class="card-sub">Save portable backups of your BrexSearch workspace.</div></div>
          <div class="row gap-6">
            <button class="btn" id="exp-sp">Export Spaces JSON</button>
            <button class="btn" id="exp-bm">Export Bookmarks HTML</button>
            <button class="btn" id="exp-pw">Export Passwords CSV</button>
          </div>
        </div>
      </div>
    </div>`;
    el.querySelector("#imp-browser")?.addEventListener("change", (e) => {
      state.selectedImportBrowser = e.target.value;
      const b = browsers.find((x) => x.name === state.selectedImportBrowser);
      state.selectedImportProfile = b?.profiles[0]?.id || null;
      if (state.selectedImportProfile) post({ type: "import_preview", browserName: state.selectedImportBrowser, profileId: state.selectedImportProfile });
      renderImportingPage(s, el);
    });
    el.querySelector("#imp-profile")?.addEventListener("change", (e) => {
      state.selectedImportProfile = e.target.value;
      post({ type: "import_preview", browserName: state.selectedImportBrowser, profileId: state.selectedImportProfile });
    });
    el.querySelector("#imp-pw")?.addEventListener("change", (e) => {
      state.importPasswords = e.target.checked;
    });
    el.querySelector("#imp-go")?.addEventListener("click", () =>
      post({ type: "import_execute", browserName: state.selectedImportBrowser, profileId: state.selectedImportProfile, bookmarks: true, history: true, passwords: !!state.importPasswords, spaces: true })
    );
    el.querySelector("#imp-file").onclick = () => post({ type: "import_file" });
    el.querySelector("#exp-sp").onclick = () => post({ type: "export_spaces" });
    el.querySelector("#exp-bm").onclick = () => post({ type: "export_bookmarks" });
    el.querySelector("#exp-pw").onclick = () => post({ type: "export_passwords" });
  }

  function renderPasswordsPage(s, el) {
    const rev = s.revealedCredentials || {};
    el.innerHTML = `<div style="max-width:860px;margin:0 auto">
      <div class="row" style="justify-content:space-between;margin-bottom:16px">
        <h2 class="page-title" style="margin:0">Passwords & Autofill</h2>
        <button class="btn btn-primary" id="pw-add">Add Password</button>
      </div>
      <div class="card-group">
        ${(s.credentialsSummary || []).map((c) => `<div class="card-row">
          <div>
            <div class="card-label">${esc(c.host)}</div>
            <div class="card-sub">${esc(c.username)} · ${rev[c.id] ? esc(rev[c.id]) : "••••••••••"}</div>
          </div>
          <div class="row gap-6">
            <button class="btn" data-pw-rev="${c.id}">Reveal</button>
            <button class="btn btn-danger" data-pw-del="${c.id}">Delete</button>
          </div>
        </div>`).join("") || `<div class="card-row"><span class="card-sub">No passwords stored yet.</span></div>`}
      </div>
    </div>`;
    el.querySelector("#pw-add").onclick = () => {
      openPromptModal({
        title: "Add Credential",
        submitLabel: "Save Password",
        fields: [
          { id: "host", label: "Website Host", value: "", placeholder: "github.com" },
          { id: "username", label: "Username or Email", value: "", placeholder: "you@example.com" },
          { id: "password", label: "Password", type: "password", value: "", placeholder: "••••••••" },
        ],
        onSubmit: ({ host, username, password }) => {
          if (host && password) post({ type: "save_credential", host, username, password });
        },
      });
    };
    el.querySelectorAll("[data-pw-rev]").forEach((b) => b.onclick = () => post({ type: "reveal_credential", id: b.dataset.pwRev }));
    el.querySelectorAll("[data-pw-del]").forEach((b) => b.onclick = () => post({ type: "delete_credential", id: b.dataset.pwDel }));
  }

  function renderWhatsNewPage(s, el) {
    el.innerHTML = `<div style="max-width:740px;margin:0 auto">
      <h2 class="page-title">What's New in BrexSearch ${esc(s.version)}</h2>
      <div class="card-group">
        <div class="card-row"><div><div class="card-label">Pure Native Rust Architecture + Chromium WebView2</div><div class="card-sub">Multi-pane Split View (up to 4 panes), OKLab adaptive Space washes, Live RSS pin folders, Dusk page darkening, Site Veil element hiding, DPAPI encrypted credential vault + Windows Hello unlock, and Authenticode-verified Coding Agent bridge.</div></div></div>
      </div>
    </div>`;
  }

  // Modal & Popover Controllers
  function openOmnibox(prefill = "", opts = {}) {
    if (Date.now() - state.lastModalClosedMs < 80 && !prefill && !opts.targetTabId && !opts.newTab) return;
    document.getElementById("overlay-layer").innerHTML = "";
    state.modal = "omnibox";
    state.omniboxQuery = prefill;
    state.omniboxNavigated = false;
    state.omniboxIndex = 0;
    state.omniboxTargetTabId = opts.targetTabId || null;
    state.omniboxNewTab = Boolean(opts.newTab);
    state.omniboxReqId++;
    post({ type: "omnibox_query", query: prefill, requestId: state.omniboxReqId });
    renderOverlay();
  }

  function openModal(name) {
    document.getElementById("overlay-layer").innerHTML = "";
    state.contextMenuOpen = false;
    document.getElementById("context-menu").classList.add("hidden");
    state.modal = name;
    renderOverlay();
  }

  function openPromptModal(config) {
    state.promptConfig = config;
    openModal("prompt");
  }

  function closeAllModals() {
    if (state.modal === "peek") post({ type: "close_peek" });
    if (state.modal === "welcome") post({ type: "update_settings", patch: { welcomed: true } });
    if (state.welcomeTimer) {
      clearInterval(state.welcomeTimer);
      state.welcomeTimer = null;
    }
    state.modal = null;
    state.promptConfig = null;
    state.linkRulesDraft = null;
    state.omniboxTargetTabId = null;
    state.omniboxNewTab = false;
    state.contextMenuOpen = false;
    state.deckEditing = false;
    state.deckPresenting = false;
    state.dialDragging = false;
    state.justDraggedDial = false;
    state.lastModalClosedMs = Date.now();
    document.getElementById("overlay-layer").innerHTML = "";
    const prevImg = document.getElementById("modal-preview-bg");
    if (prevImg) prevImg.removeAttribute("src");
    document.getElementById("modal-backdrop")?.classList.remove("clear-bg");
    document.getElementById("context-menu").classList.add("hidden");
    if (document.activeElement && document.activeElement !== document.body) {
      document.activeElement.blur?.();
    }
    renderOverlay();
  }

  function renderPromptModal(layer) {
    const cfg = state.promptConfig;
    if (!cfg) return closeAllModals();
    const fields = cfg.fields || [];
    const swatches = cfg.swatches || null;
    let selectedColor = cfg.defaultColor || (swatches ? swatches[0] : "#6366F1");
    layer.innerHTML = `<div class="modal-card" style="width:min(400px,92vw)">
      <div class="row" style="justify-content:space-between;margin-bottom:12px">
        <strong style="font-size:15px">${esc(cfg.title || "Edit")}</strong>
        <button type="button" class="icon-btn" id="pr-x">${icon("close")}</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px">
        ${fields
          .map(
            (f, i) => `<div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-bottom:4px">${esc(f.label)}</div>
            <input class="input" style="width:100%" data-pr-fld="${esc(f.id)}" type="${esc(f.type || "text")}" value="${esc(f.value || "")}" placeholder="${esc(f.placeholder || "")}" ${i === 0 ? "autofocus" : ""} />
          </div>`
          )
          .join("")}
        ${
          swatches
            ? `<div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-bottom:6px">Group Color</div>
            <div class="row gap-8" style="flex-wrap:wrap">
              ${swatches.map((hex) => `<span class="theme-swatch ${hex.toUpperCase() === selectedColor.toUpperCase() ? "is-selected" : ""}" data-pr-swatch="${esc(hex)}" style="--swatch:${esc(hex)};--swatch-2:${esc(hex)}"></span>`).join("")}
            </div>
          </div>`
            : ""
        }
      </div>
      <div class="row" style="justify-content:flex-end;gap:8px">
        <button type="button" class="btn" id="pr-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="pr-ok">${esc(cfg.submitLabel || "Save")}</button>
      </div>
    </div>`;

    const submit = () => {
      const vals = { colourHex: selectedColor };
      fields.forEach((f) => {
        vals[f.id] = layer.querySelector(`[data-pr-fld="${f.id}"]`)?.value?.trim() || "";
      });
      closeAllModals();
      cfg.onSubmit?.(vals);
    };
    layer.querySelectorAll("[data-pr-swatch]").forEach((btn) => {
      btn.onclick = () => {
        selectedColor = btn.dataset.prSwatch;
        layer.querySelectorAll("[data-pr-swatch]").forEach((b) => b.classList.toggle("is-selected", b === btn));
      };
    });
    layer.querySelector("#pr-x").onclick = closeAllModals;
    layer.querySelector("#pr-cancel").onclick = closeAllModals;
    layer.querySelector("#pr-ok").onclick = submit;
    const firstInp = layer.querySelector("[data-pr-fld]");
    if (firstInp) {
      firstInp.focus();
      firstInp.select();
    }
    layer.querySelectorAll("[data-pr-fld]").forEach((inp) => {
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); submit(); }
        if (e.key === "Escape") closeAllModals();
      });
    });
    layer.onclick = (e) => { if (e.target === layer) closeAllModals(); };
  }

  function renderOverlay() {
    const layer = document.getElementById("overlay-layer");
    const backdrop = document.getElementById("modal-backdrop");
    const s = state.s;
    const active = Boolean(state.modal && s);

    layer.classList.toggle("hidden", !active);
    backdrop.classList.toggle("hidden", !active);
    backdrop.classList.toggle("clear-bg", state.modal === "omnibox");

    if (!active) {
      layer.innerHTML = "";
      scheduleGeometrySync();
      return;
    }

    const prevImg = document.getElementById("modal-preview-bg");
    if (prevImg) {
      if (s.livePreviewDataUrl && s.livePreviewDataUrl.startsWith("data:")) {
        prevImg.src = s.livePreviewDataUrl;
      } else {
        prevImg.removeAttribute("src");
      }
    }

    layer.classList.toggle(
      "centered",
      ["switcher", "peek", "welcome", "consent", "quit", "themesdrawer", "linkrules", "workspacehub", "decks", "prompt"].includes(state.modal)
    );

    if (state.modal === "omnibox") renderOmniboxModal(s, layer);
    else if (state.modal === "prompt") renderPromptModal(layer);
    else if (state.modal === "switcher") renderSwitcherModal(s, layer);
    else if (state.modal === "peek") renderPeekModal(s, layer);
    else if (state.modal === "spacepicker") renderSpacePickerModal(s, layer);
    else if (state.modal === "linkrules") renderLinkRulesModal(s, layer);
    else if (state.modal === "workspacehub") renderWorkspaceHubModal(s, layer);
    else if (state.modal === "decks") renderDecksModal(s, layer);
    else if (state.modal === "sitecard") renderSiteCardModal(s, layer);
    else if (state.modal === "mainmenu") renderMainMenuModal(s, layer);
    else if (state.modal === "downloads") renderDownloadsModal(s, layer);
    else if (state.modal === "themesdrawer") renderThemesModal(s, layer);
    else if (state.modal === "welcome") renderWelcomeModal(s, layer);
    else if (state.modal === "consent") renderConsentModal(s, layer);
    else if (state.modal === "quit") renderQuitModal(layer);

    scheduleGeometrySync();
  }

  function dispatchOmniboxNavigation(input, shift = false) {
    const payload = { type: "navigate", input, shift };
    if (state.omniboxTargetTabId) {
      payload.targetTabId = state.omniboxTargetTabId;
    } else if (state.omniboxNewTab) {
      payload.newTab = true;
    }
    post(payload);
  }

  function executeOmniboxChoice(idx, shift = false) {
    const s = state.s;
    const items = state.omniboxResults || [];
    const inp = document.getElementById("omni-input");
    const q = (inp ? inp.value : state.omniboxQuery || "").trim();

    if (!q) {
      const it = items[idx];
      if (it?.target) {
        dispatchOmniboxNavigation(it.target, shift);
        closeAllModals();
      }
      return;
    }

    const it = items[idx];
    // Unless user arrowed down to a specific row or enabled returnTakesTopSuggestion (or used '>command'),
    // pressing Enter directly executes the web search / direct URL / site prefix cleanly.
    if (
      !state.omniboxNavigated &&
      !s?.settings?.returnTakesTopSuggestion &&
      !q.startsWith(">") &&
      it &&
      it.kind !== "siteSearch" &&
      it.kind !== "search" &&
      it.subtitle !== "Open address"
    ) {
      dispatchOmniboxNavigation(q, shift);
      closeAllModals();
      return;
    }

    if (!it) {
      dispatchOmniboxNavigation(q, shift);
      closeAllModals();
      return;
    }
    if (it.kind === "command" && it.commandId) {
      post({ type: "trigger_command", commandId: it.commandId });
    } else if ((it.kind === "openTab" || it.kind === "pinnedTab") && it.tabId && !state.omniboxTargetTabId) {
      post({ type: "select_tab", tabId: it.tabId });
    } else {
      dispatchOmniboxNavigation(it.target, shift);
    }
    closeAllModals();
  }

  function renderOmniboxList(s, layer) {
    const listEl = layer.querySelector("#omni-list");
    if (!listEl) return;
    const badge = layer.querySelector("#omni-engine-badge");
    const engName = ENGINE_LABELS[s.settings.searchEngine] || s.settings.searchEngine;
    if (badge) badge.textContent = engName;

    const items = state.omniboxResults || [];
    const q = (layer.querySelector("#omni-input")?.value ?? state.omniboxQuery ?? "").trim();

    if (items.length === 0) {
      listEl.innerHTML = q
        ? `<div class="omni-item selected" data-omni-go="0">
             <span class="addr-icon">${icon("search")}</span>
             <span style="flex:1">Search ${esc(engName)} for "${esc(q)}"</span>
             <span class="omni-badge">Web Search</span>
           </div>`
        : `<div class="omni-item" style="opacity:0.6;cursor:default">
             <span class="addr-icon">${icon("search")}</span>
             <span>Type a website, search query, <code>gh repo</code>, or <code>&gt;command</code></span>
           </div>`;
      listEl.querySelector("[data-omni-go]")?.addEventListener("click", (e) => {
        dispatchOmniboxNavigation(q, e.shiftKey);
        closeAllModals();
      });
      return;
    }

    listEl.innerHTML = items
      .slice(0, 12)
      .map(
        (it, idx) => `<div class="omni-item ${idx === state.omniboxIndex ? "selected" : ""}" data-omni-idx="${idx}">
          <span class="addr-icon">${icon(it.kind === "command" ? "settings" : it.kind === "bookmark" ? "bookmark" : it.kind === "openTab" || it.kind === "pinnedTab" ? "layers" : "search")}</span>
          <div style="min-width:0;flex:1">
            <div style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.title)}</div>
            ${it.subtitle ? `<div style="font-size:11px;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.subtitle)}</div>` : ""}
          </div>
          <span class="omni-badge">${esc(KIND_LABELS[it.kind] || it.kind)}</span>
        </div>`
      )
      .join("");

    listEl.querySelectorAll("[data-omni-idx]").forEach((row) =>
      row.addEventListener("click", (e) => {
        state.omniboxNavigated = true;
        executeOmniboxChoice(Number(row.dataset.omniIdx), e.shiftKey);
      })
    );
    listEl.querySelector(".omni-item.selected")?.scrollIntoView({ block: "nearest" });
  }

  function renderOmniboxModal(s, layer) {
    const engName = ENGINE_LABELS[s.settings.searchEngine] || s.settings.searchEngine;
    const ph = state.omniboxTargetTabId
      ? `Search for Split Pane (${engName}), enter URL, or >command…`
      : state.omniboxNewTab
        ? `Open New Tab with ${engName}, URL, gh repo, or >command…`
        : `Search ${engName}, enter URL, gh repo, or >command…`;
    if (!layer.querySelector("#omni-card")) {
      layer.innerHTML = `
        <div class="omnibox-card" id="omni-card">
          <div class="omnibox-input-row">
            <span class="addr-icon">${icon("search")}</span>
            <input id="omni-input" class="omnibox-input" placeholder="${esc(ph)}" value="${esc(state.omniboxQuery)}" autocomplete="off" />
            <span class="omni-badge" id="omni-engine-badge">${esc(engName)}</span>
          </div>
          <div class="omnibox-results" id="omni-list"></div>
        </div>`;

      const inp = layer.querySelector("#omni-input");
      inp.addEventListener("input", () => {
        state.omniboxQuery = inp.value;
        state.omniboxNavigated = false;
        state.omniboxIndex = 0;
        state.omniboxReqId++;
        post({ type: "omnibox_query", query: inp.value, requestId: state.omniboxReqId });
      });
      inp.addEventListener("keydown", (e) => {
        const len = (state.omniboxResults || []).length;
        if (e.key === "Escape") {
          e.preventDefault();
          closeAllModals();
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          if (len > 0) {
            state.omniboxNavigated = true;
            state.omniboxIndex = Math.min(len - 1, state.omniboxIndex + 1);
            renderOmniboxList(state.s || s, layer);
          }
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          if (len > 0) {
            state.omniboxNavigated = true;
            state.omniboxIndex = Math.max(0, state.omniboxIndex - 1);
            renderOmniboxList(state.s || s, layer);
          }
        } else if (e.key === "Enter") {
          e.preventDefault();
          executeOmniboxChoice(state.omniboxIndex, e.shiftKey);
        }
      });
      layer.onclick = (e) => { if (e.target === layer && !IS_LAUNCHER) closeAllModals(); };
      inp.focus();
      if (inp.value) inp.select();
    }
    renderOmniboxList(s, layer);
  }

  function renderSwitcherList(s, layer) {
    const grid = layer.querySelector("#sw-grid");
    if (!grid) return;
    const order = new Map((s.recentTabOrder || []).map((id, i) => [id, i]));
    const sorted = [...s.tabs].sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
    const q = state.switcherQuery.toLowerCase();
    const filtered = sorted.filter((t) => !q || (t.title || t.url).toLowerCase().includes(q));
    state._switcherFiltered = filtered;
    if (state.switcherIndex >= filtered.length) state.switcherIndex = Math.max(0, filtered.length - 1);
    grid.innerHTML = filtered
      .map(
        (t, idx) => `<div class="switcher-tile ${t.id === s.activeTabId ? "active" : ""} ${idx === state.switcherIndex ? "selected" : ""}" data-sw-tab="${t.id}" data-sw-idx="${idx}">
          <button class="switcher-tile-close" data-sw-close="${t.id}" title="Close Tab">${icon("close")}</button>
          <div class="row gap-6" style="padding-right:18px">${tabGlyphHtml(t)}<strong style="font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.customName || t.title || "New Tab")}</strong></div>
          <div style="font-size:11px;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.url || "Home")}</div>
        </div>`
      )
      .join("");
    grid.querySelectorAll("[data-sw-tab]").forEach((tile) => {
      tile.onclick = (e) => {
        if (e.target.closest("[data-sw-close]")) {
          e.stopPropagation();
          post({ type: "close_tab", tabId: tile.dataset.swTab });
          return;
        }
        post({ type: "select_tab", tabId: tile.dataset.swTab });
        closeAllModals();
      };
    });
    grid.querySelector(".switcher-tile.selected")?.scrollIntoView({ block: "nearest" });
  }

  function renderSwitcherModal(s, layer) {
    if (!layer.querySelector(".switcher-card")) {
      state.switcherIndex = 0;
      layer.innerHTML = `
        <div class="switcher-card">
          <div class="row gap-8">
            <span class="addr-icon">${icon("layers")}</span>
            <input id="sw-inp" class="omnibox-input" placeholder="Filter open tabs…" value="${esc(state.switcherQuery)}" />
          </div>
          <div class="switcher-grid" id="sw-grid"></div>
        </div>`;
      const inp = layer.querySelector("#sw-inp");
      inp.oninput = () => {
        state.switcherQuery = inp.value;
        state.switcherIndex = 0;
        renderSwitcherList(state.s || s, layer);
      };
      inp.onkeydown = (e) => {
        const list = state._switcherFiltered || [];
        if (e.key === "Escape") {
          e.preventDefault();
          closeAllModals();
        } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          if (list.length > 0) {
            state.switcherIndex = (state.switcherIndex + 1) % list.length;
            renderSwitcherList(state.s || s, layer);
          }
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          if (list.length > 0) {
            state.switcherIndex = (state.switcherIndex - 1 + list.length) % list.length;
            renderSwitcherList(state.s || s, layer);
          }
        } else if (e.key === "Enter") {
          const picked = list[state.switcherIndex] || list[0];
          if (picked) {
            post({ type: "select_tab", tabId: picked.id });
            closeAllModals();
          }
        }
      };
      layer.onclick = (e) => { if (e.target === layer) closeAllModals(); };
      inp.focus();
    }
    renderSwitcherList(s, layer);
  }

  function renderPeekModal(s, layer) {
    layer.innerHTML = `
      <div id="peek-card" style="width:min(940px,80vw);height:min(720px,80vh);border-radius:14px;border:1px solid var(--border-strong);background:var(--surface-elevated);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,0.6)">
        <div style="height:44px;padding:0 14px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border-subtle)">
          <span style="font-size:12px;color:var(--text-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.peekUrl || "")}</span>
          <div class="row gap-6">
            <button class="btn btn-primary" id="peek-promote">Open in Tab</button>
            <button class="btn" id="peek-close">Close</button>
          </div>
        </div>
        <div style="flex:1"></div>
      </div>`;
    layer.querySelector("#peek-promote").onclick = () => post({ type: "promote_peek" });
    layer.querySelector("#peek-close").onclick = () => closeAllModals();
    layer.onclick = (e) => { if (e.target === layer) closeAllModals(); };
  }

  function renderSpacePickerModal(s, layer) {
    if (state.dialDragging || (document.activeElement && document.activeElement.id === "sp-name" && layer.querySelector("#sp-popover"))) {
      return;
    }
    const sp = s.spaces.find((x) => x.id === (state.spacePickerId || s.activeSpaceId)) || s.spaces[0];
    const swatches = (s.officialSwatches && s.officialSwatches.length)
      ? s.officialSwatches
      : [
          { theme: "neutral", name: "Neutral", hex: "#e3e6ec", secondary: "#d3cdd6" },
          { theme: "green", name: "Green", hex: "#3eb489", secondary: "#c8e8ad" },
          { theme: "blue", name: "Blue", hex: "#3a88c4", secondary: "#cfefe9" },
          { theme: "purple", name: "Purple", hex: "#5f5b9e", secondary: "#e2bebf" },
          { theme: "yellow", name: "Yellow", hex: "#e3ac38", secondary: "#f9e6c0" },
          { theme: "pink", name: "Pink", hex: "#d37b8b", secondary: "#d4d5f0" },
          { theme: "red", name: "Red", hex: "#c1575c", secondary: "#fcd098" },
          { theme: "orange", name: "Orange", hex: "#d87249", secondary: "#ffd1b1" },
        ];
    const level = Math.max(0, Math.min(11, Number(sp.contrastLevel ?? 3)));
    const sbEl = document.getElementById("sidebar");
    const sbRect = sbEl ? sbEl.getBoundingClientRect() : { right: 232, left: 0, width: 232 };
    const isRight = s.settings.tabsLayout === "right";
    const popW = 312;
    const posStyle =
      s.settings.tabsLayout === "top" || window.innerWidth < 540
        ? `left:50%;top:64px;transform:translateX(-50%)`
        : isRight
          ? `left:${Math.max(12, sbRect.left - popW - 12)}px;top:64px`
          : `left:${Math.min(window.innerWidth - popW - 12, Math.max(12, Math.round(sbRect.right + 10)))}px;top:64px`;

    const KNOB_TICKS = [
      [-51.28, 21.24, -55.89, 23.15],
      [-55.5, 0, -60.5, 0],
      [-51.28, -21.24, -55.89, -23.15],
      [-39.24, -39.24, -42.78, -42.78],
      [-21.24, -51.28, -23.15, -55.89],
      [0, -53.5, 0, -62.5],
      [21.24, -51.28, 23.15, -55.89],
      [39.24, -39.24, 42.78, -42.78],
      [51.28, -21.24, 55.89, -23.15],
      [55.5, 0, 60.5, 0],
      [51.28, 21.24, 55.89, 23.15],
    ];
    const STAR_POINTS = "43.13,38.63 44.25,41.59 47.41,41.74 44.94,43.72 45.78,46.77 43.13,45.03 40.48,46.77 41.32,43.72 38.85,41.74 42.01,41.59";

    const SEG_RECTS = [
      '<rect class="knob-lcd-segment" rx="0.5" x="0.9" y="0" width="4.2" height="1.6"></rect>',
      '<rect class="knob-lcd-segment" rx="0.5" x="4.4" y="0.9" width="1.6" height="4.2"></rect>',
      '<rect class="knob-lcd-segment" rx="0.5" x="4.4" y="6.9" width="1.6" height="4.2"></rect>',
      '<rect class="knob-lcd-segment" rx="0.5" x="0.9" y="10.4" width="4.2" height="1.6"></rect>',
      '<rect class="knob-lcd-segment" rx="0.5" x="0" y="6.9" width="1.6" height="4.2"></rect>',
      '<rect class="knob-lcd-segment" rx="0.5" x="0" y="0.9" width="1.6" height="4.2"></rect>',
      '<rect class="knob-lcd-segment" rx="0.5" x="0.9" y="5.2" width="4.2" height="1.6"></rect>',
    ].join("");

    const SEG_MAP = {
      "0": [1, 1, 1, 1, 1, 1, 0],
      "1": [0, 1, 1, 0, 0, 0, 0],
      "2": [1, 1, 0, 1, 1, 0, 1],
      "3": [1, 1, 1, 1, 0, 0, 1],
      "4": [0, 1, 1, 0, 0, 1, 1],
      "5": [1, 0, 1, 1, 0, 1, 1],
      "6": [1, 0, 1, 1, 1, 1, 1],
      "7": [1, 1, 1, 0, 0, 0, 0],
      "8": [1, 1, 1, 1, 1, 1, 1],
      "9": [1, 1, 1, 1, 0, 1, 1],
    };

    const activeSw = swatches.find((x) => x.hex.toUpperCase() === (sp.colourHex || "").toUpperCase());
    const initSec = activeSw?.secondary || sp.colourHex;

    layer.innerHTML = `
      <div class="space-popover" id="sp-popover" style="${posStyle};--swatch:${esc(sp.colourHex)};--swatch-2:${esc(initSec)}">
        <div class="theme-swatches">
          ${swatches
            .map((sw) => {
              const sel = sw.hex.toUpperCase() === (sp.colourHex || "").toUpperCase();
              return `<span class="theme-swatch ${sel ? "is-selected" : ""}" data-theme="${esc(sw.theme || sw.name)}" data-primary="${esc(sw.hex)}" data-secondary="${esc(sw.secondary || sw.hex)}" style="--swatch:${esc(sw.hex)};--swatch-2:${esc(sw.secondary || sw.hex)}" title="${esc(sw.name)}"></span>`;
            })
            .join("")}
        </div>
        <div class="knob-panel" id="sp-dial-card">
          <div class="knob" id="sp-dial-stage" style="--turn:${(-112.5 + level * 22.5).toFixed(1)}deg" title="Drag knob, scroll wheel, or click notch (0 to 11)">
            <svg class="knob-ticks" id="sp-dial-ticks" viewBox="-66 -66 132 132">
              ${KNOB_TICKS.map(([x1, y1, x2, y2], i) => `<line class="knob-tick ${i <= level ? "is-lit" : ""}" data-position="${i}" style="--i:${i}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"></line>`).join("")}
              <polygon class="knob-tick knob-tick--star ${level === 11 ? "is-lit" : ""}" data-position="11" points="${STAR_POINTS}"></polygon>
            </svg>
            <div class="knob-body">
              <svg class="knob-grip" id="sp-dial-knob" viewBox="-42 -42 84 84">
                <circle class="knob-ridges knob-ridges--light" r="38.5"></circle>
                <circle class="knob-ridges" r="38.5"></circle>
                <circle class="knob-indicator" cy="-24.5" r="4.5"></circle>
              </svg>
            </div>
          </div>
          <svg class="knob-lcd" id="sp-dial-lcd" viewBox="0 0 35 20" aria-label="Contrast level ${String(level).padStart(2, "0")}">
            <rect class="knob-lcd-screen" x="0.25" y="0.25" width="34.5" height="19.5" rx="5.75"></rect>
            <g transform="translate(11.2 4) skewX(-6.8)">
              <g data-digit="0" transform="translate(0 0)">${SEG_RECTS}</g>
              <g data-digit="1" transform="translate(8 0)">${SEG_RECTS}</g>
            </g>
          </svg>
        </div>
        <div class="sp-controls-card">
          <div class="row" style="justify-content:space-between;margin-bottom:8px">
            <span style="font-size:12px;font-weight:600;color:var(--text-secondary)">Profiles &amp; Color</span>
            <button class="icon-btn" id="sp-x" style="width:22px;height:22px">${icon("close")}</button>
          </div>
          <div class="sp-tabs-strip" style="margin-bottom:8px">
            ${s.spaces.map((x) => `<button type="button" class="sp-tab-chip ${x.id === sp.id ? "active" : ""}" data-sp-pick="${x.id}"><span class="space-dot" style="background:${esc(x.colourHex)};width:8px;height:8px"></span><span>${esc(x.name)}</span></button>`).join("")}
            <button type="button" class="sp-tab-chip" id="sp-new">+ New</button>
          </div>
          <div class="row gap-6" style="margin-bottom:8px">
            <input id="sp-name" class="input" style="flex:1;height:28px;font-size:12px" value="${esc(sp.name)}" placeholder="Profile Name" />
            <select id="sp-theme" class="select" style="height:28px;font-size:11.5px;max-width:128px" title="Profile Home Theme">
              <option value="" ${!sp.homeTheme ? "selected" : ""}>Default Theme</option>
              ${HOME_THEMES.map(([id, nm]) => `<option value="${id}" ${sp.homeTheme === id ? "selected" : ""}>${nm}</option>`).join("")}
            </select>
          </div>
          <div class="row gap-6" style="justify-content:center;flex-wrap:wrap">
            <button class="btn" style="height:26px;padding:0 9px;font-size:11px" id="sp-toggle-signin">${sp.sharesSignIns ? "Shared Logins" : "Isolated"}</button>
            <button class="btn" style="height:26px;padding:0 9px;font-size:11px" id="sp-link-rules">${icon("link")}<span>Rules</span></button>
            ${s.spaces.length > 1 ? `<button class="btn btn-danger" style="height:26px;padding:0 9px;font-size:11px" id="sp-del">Delete</button>` : ""}
          </div>
        </div>
      </div>`;

    let liveLvl = level;
    let liveHex = sp.colourHex;
    let liveSec = initSec;
    const popEl = layer.querySelector("#sp-popover");
    const dialStage = layer.querySelector("#sp-dial-stage");
    const lcdSvg = layer.querySelector("#sp-dial-lcd");

    const hexToRgb = (hx) => {
      let c = (hx || "#3a88c4").replace("#", "").trim();
      if (c.length === 3) c = c.split("").map((ch) => ch + ch).join("");
      const n = parseInt(c, 16);
      return Number.isNaN(n) ? [58, 136, 196] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const mixHex = (h1, h2, t) => {
      const [r1, g1, b1] = hexToRgb(h1);
      const [r2, g2, b2] = hexToRgb(h2);
      const k = Math.max(0, Math.min(1, t));
      return `rgb(${Math.round(r1 + (r2 - r1) * k)}, ${Math.round(g1 + (g2 - g1) * k)}, ${Math.round(b1 + (b2 - b1) * k)})`;
    };

    const paintLcd = (lvl) => {
      const txt = String(lvl).padStart(2, "0");
      lcdSvg.setAttribute("aria-label", `Contrast level ${txt}`);
      [0, 1].forEach((di) => {
        const mask = SEG_MAP[txt[di]] || SEG_MAP["0"];
        const rects = lcdSvg.querySelectorAll(`[data-digit="${di}"] .knob-lcd-segment`);
        rects.forEach((el, si) => el.classList.toggle("is-on", Boolean(mask[si])));
      });
    };

    const previewVisual = (lvl, hex, secHex) => {
      liveLvl = lvl;
      liveHex = hex;
      liveSec = secHex || hex;
      popEl.style.setProperty("--swatch", hex);
      popEl.style.setProperty("--swatch-2", liveSec);
      dialStage.style.setProperty("--turn", `${(-112.5 + lvl * 22.5).toFixed(1)}deg`);
      paintLcd(lvl);
      popEl.querySelectorAll(".knob-tick").forEach((el) => {
        const p = Number(el.dataset.position);
        el.classList.toggle("is-lit", p === 11 ? lvl === 11 : p <= lvl);
      });
      if (sp.id === s.activeSpaceId) {
        const rs = document.documentElement.style;
        const isDark = document.documentElement.dataset.look !== "light";
        const ratio = lvl / 11;
        const clearAmt = Math.max(0, Math.min(1, Number(s.settings?.glassClear ?? 0.35)));
        const baseOp = isDark ? 0.86 + ratio * 0.14 : 0.88 + ratio * 0.12;
        const effOp = s.settings?.glassEnabled ? Math.max(0.22, baseOp * (1 - clearAmt * 0.62)) : 1.0;
        if (isDark) {
          rs.setProperty("--wash-a", mixHex(hex, "#111520", 0.88 - ratio * 0.64));
          rs.setProperty("--wash-b", mixHex(mixHex(liveSec, hex, 0.35), "#0A0D14", 0.92 - ratio * 0.56));
        } else {
          rs.setProperty("--wash-a", mixHex(hex, "#F8FAFC", 0.86 - ratio * 0.78));
          rs.setProperty("--wash-b", mixHex(liveSec, "#E2E8F0", 0.90 - ratio * 0.76));
        }
        rs.setProperty("--wash-op", String(effOp));
      }
    };

    paintLcd(level);

    layer.querySelector("#sp-x").onclick = closeAllModals;
    layer.querySelectorAll("[data-sp-pick]").forEach((b) => {
      b.onclick = () => {
        state.spacePickerId = b.dataset.spPick;
        post({ type: "switch_space", spaceId: b.dataset.spPick });
      };
    });
    layer.querySelector("#sp-new").onclick = () => {
      openPromptModal({
        title: "New Profile / Space",
        submitLabel: "Create Profile",
        fields: [{ id: "name", label: "Profile Name", value: "Work", placeholder: "Work, Research, Shopping…" }],
        onSubmit: ({ name }) => {
          if (name) post({ type: "create_space", name });
        },
      });
    };
    layer.querySelectorAll(".theme-swatch").forEach((b) => {
      b.onclick = () => {
        const hex = b.dataset.primary;
        const sec = b.dataset.secondary || hex;
        layer.querySelectorAll(".theme-swatch").forEach((x) => x.classList.toggle("is-selected", x === b));
        previewVisual(liveLvl, hex, sec);
        post({ type: "update_space", spaceId: sp.id, colourHex: hex, contrastLevel: liveLvl });
      };
    });
    popEl.querySelectorAll(".knob-tick[data-position]").forEach((tk) => {
      tk.addEventListener("mousedown", (e) => {
        e.stopPropagation();
        const pos = Number(tk.dataset.position);
        previewVisual(pos, liveHex, liveSec);
        post({ type: "update_space", spaceId: sp.id, contrastLevel: pos });
      });
    });

    let rafId = null;
    let wheelTimer = null;
    const calcLevelFromEvt = (ev) => {
      const rect = dialStage.getBoundingClientRect();
      const dx = ev.clientX - (rect.left + rect.width / 2);
      const dy = ev.clientY - (rect.top + rect.height / 2);
      const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      if (deg >= -168.75 && deg <= -112.5) return 0;
      if (deg >= 135 || deg < -168.75) return 11;
      return Math.max(0, Math.min(11, Math.round((deg + 112.5) / 22.5)));
    };
    dialStage.onmousedown = (ev) => {
      ev.preventDefault();
      state.dialDragging = true;
      dialStage.classList.add("is-dragging");
      const applyEvt = (e) => {
        const next = calcLevelFromEvt(e);
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => previewVisual(next, liveHex, liveSec));
      };
      applyEvt(ev);
      const up = () => {
        window.removeEventListener("mousemove", applyEvt);
        window.removeEventListener("mouseup", up);
        state.dialDragging = false;
        state.justDraggedDial = true;
        setTimeout(() => { state.justDraggedDial = false; }, 120);
        dialStage.classList.remove("is-dragging");
        post({ type: "update_space", spaceId: sp.id, contrastLevel: liveLvl });
      };
      window.addEventListener("mousemove", applyEvt);
      window.addEventListener("mouseup", up);
    };
    dialStage.onwheel = (ev) => {
      ev.preventDefault();
      const next = Math.max(0, Math.min(11, liveLvl + (ev.deltaY < 0 ? 1 : -1)));
      if (next !== liveLvl) {
        previewVisual(next, liveHex, liveSec);
        clearTimeout(wheelTimer);
        wheelTimer = setTimeout(() => post({ type: "update_space", spaceId: sp.id, contrastLevel: liveLvl }), 140);
      }
    };

    layer.querySelector("#sp-name").onchange = (e) => post({ type: "update_space", spaceId: sp.id, name: e.target.value });
    layer.querySelector("#sp-theme").onchange = (e) =>
      post({ type: "update_space", spaceId: sp.id, homeTheme: e.target.value || null });
    layer.querySelector("#sp-toggle-signin").onclick = () =>
      post({ type: "update_space", spaceId: sp.id, sharesSignIns: !sp.sharesSignIns });
    layer.querySelector("#sp-link-rules").onclick = () => openModal("linkrules");
    layer.querySelector("#sp-del")?.addEventListener("click", () => {
      post({ type: "delete_space", spaceId: sp.id });
      closeAllModals();
    });
    layer.onclick = (e) => {
      if (state.justDraggedDial) return;
      if (e.target === layer) closeAllModals();
    };
  }

  function renderWorkspaceHubModal(s, layer) {
    const meetings = (s.meetings || []).filter((m) => m.spaceId === s.activeSpaceId);
    const presets = (s.splitPresets || []).filter((p) => p.spaceId === s.activeSpaceId);
    layer.innerHTML = `<div class="modal-card" style="width:min(580px,94vw);max-height:84vh;overflow:auto">
      <div class="row" style="justify-content:space-between;margin-bottom:12px">
        <div>
          <strong style="font-size:16px">Better Meetings & Split Layouts</strong>
          <div class="card-sub">Open calls side-by-side with agendas & save recurring 1:1 split layouts</div>
        </div>
        <button class="icon-btn" id="hub-x">${icon("close")}</button>
      </div>
      <div class="card-group" style="margin-bottom:14px">
        <div class="card-row card-row-stack">
          <div class="card-label">Schedule Meeting Split</div>
          <div class="row gap-6" style="flex-wrap:wrap">
            <input id="mt-title" class="input" style="flex:1;min-width:140px" placeholder="Title (e.g. 1:1 Design Sync)" />
            <input id="mt-mins" class="input" style="width:76px" type="number" min="1" value="10" title="Starts in minutes" />
          </div>
          <div class="row gap-6" style="flex-wrap:wrap">
            <input id="mt-call" class="input" style="flex:1;min-width:160px" value="https://meet.google.com/" placeholder="Call URL" />
            <input id="mt-notes" class="input" style="flex:1;min-width:160px" value="https://docs.google.com/" placeholder="Agenda / Doc URL" />
            <button type="button" class="btn btn-primary" id="mt-add">Add</button>
          </div>
        </div>
        ${meetings.map((m) => {
          const mins = Math.round((new Date(m.startUtc).getTime() - Date.now()) / 60000);
          return `<div class="card-row">
            <div><div class="card-label">${esc(m.title)}</div><div class="card-sub">${mins <= 0 ? "Starting now" : `In ${mins} min`} · Call + Notes split</div></div>
            <div class="row gap-6">
              <button class="btn btn-primary" data-mt-open="${m.id}">Open Split</button>
              <button class="icon-btn" data-mt-rm="${m.id}">${icon("trash")}</button>
            </div>
          </div>`;
        }).join("")}
      </div>
      <div class="card-group">
        <div class="card-row">
          <div><div class="card-label">Saved Split Presets</div><div class="card-sub">One-click recurring multi-pane setups</div></div>
          <div class="row gap-6">
            <input id="sp-preset-name" class="input" style="width:150px" placeholder="Preset name…" />
            <button class="btn btn-primary" id="sp-preset-save">Save Current</button>
          </div>
        </div>
        ${presets.length === 0
          ? `<div class="card-row"><span class="card-sub">No saved split layouts yet. Open tabs or split panes and click "Save Current".</span></div>`
          : presets.map((pr) => `<div class="card-row">
              <div><div class="card-label">${esc(pr.name)}</div><div class="card-sub">${pr.urls.map((u) => hostOf(u) || u).join("  |  ")}</div></div>
              <div class="row gap-6">
                <button class="btn" data-pr-open="${pr.id}">Launch</button>
                <button class="icon-btn" data-pr-rm="${pr.id}">${icon("trash")}</button>
              </div>
            </div>`).join("")}
      </div>
    </div>`;
    layer.querySelector("#hub-x").onclick = closeAllModals;
    layer.querySelector("#mt-add").onclick = () => {
      post({
        type: "add_meeting",
        title: layer.querySelector("#mt-title").value,
        minutesFromNow: Number(layer.querySelector("#mt-mins").value || 10),
        callUrl: layer.querySelector("#mt-call").value,
        notesUrl: layer.querySelector("#mt-notes").value,
      });
    };
    layer.querySelectorAll("[data-mt-open]").forEach((b) => {
      b.onclick = () => { post({ type: "open_meeting_split", meetingId: b.dataset.mtOpen }); closeAllModals(); };
    });
    layer.querySelectorAll("[data-mt-rm]").forEach((b) => {
      b.onclick = () => post({ type: "remove_meeting", meetingId: b.dataset.mtRm });
    });
    layer.querySelector("#sp-preset-save").onclick = () => {
      post({ type: "save_split_preset", name: layer.querySelector("#sp-preset-name").value || "Focus Split" });
    };
    layer.querySelectorAll("[data-pr-open]").forEach((b) => {
      b.onclick = () => { post({ type: "open_split_preset", presetId: b.dataset.prOpen }); closeAllModals(); };
    });
    layer.querySelectorAll("[data-pr-rm]").forEach((b) => {
      b.onclick = () => post({ type: "remove_split_preset", presetId: b.dataset.prRm });
    });
    layer.onclick = (e) => { if (e.target === layer) closeAllModals(); };
  }

  function renderDecksModal(s, layer) {
    const decks = (s.decks || []).filter((d) => d.spaceId === s.activeSpaceId);
    const activeDeck = decks.find((d) => d.id === state.activeDeckId) || decks[0] || null;
    const slides = activeDeck?.slides || [];
    const sIdx = Math.max(0, Math.min(slides.length - 1, state.deckSlideIdx || 0));
    const slide = slides[sIdx] || null;
    const spTabsCount = (s.tabs || []).filter((t) => t.spaceId === s.activeSpaceId && t.url && !t.url.startsWith("search://")).length;
    const accent = activeDeck?.accentHex || "#5f5b9e";
    const swatches = (s.officialSwatches && s.officialSwatches.length)
      ? s.officialSwatches
      : [{ hex: "#3eb489" }, { hex: "#3a88c4" }, { hex: "#5f5b9e" }, { hex: "#e3ac38" }, { hex: "#d37b8b" }, { hex: "#c1575c" }, { hex: "#d87249" }];

    layer.innerHTML = `<div class="modal-card deck-modal-card ${state.deckPresenting ? "is-presenting" : ""}" style="--deck-accent:${esc(accent)}">
      <div class="row deck-hide-present" style="justify-content:space-between">
        <div>
          <strong style="font-size:16px">Decks Studio</strong>
          <div class="card-sub">Turn ${spTabsCount} active tab${spTabsCount === 1 ? "" : "s"} in this Space into editable slides</div>
        </div>
        <button class="icon-btn" id="dk-x">${icon("close")}</button>
      </div>
      <div class="row gap-6 deck-hide-present">
        <input id="dk-topic" class="input" style="flex:1" placeholder="Topic (e.g. Q2 Product Launch Plan)…" />
        <button class="btn btn-primary" id="dk-gen">Create Deck</button>
      </div>
      ${
        decks.length > 0
          ? `<div class="sp-tabs-strip deck-hide-present" style="margin-bottom:2px">
              ${decks.map((d) => `<button type="button" class="sp-tab-chip ${activeDeck?.id === d.id ? "active" : ""}" data-dk-sel="${d.id}">${esc(d.title)}</button>`).join("")}
            </div>`
          : ""
      }
      ${
        slide
          ? `<div class="deck-studio-grid">
              <div class="deck-slide-rail deck-hide-present">
                ${slides
                  .map(
                    (sl, i) => `<button type="button" class="deck-thumb-btn ${i === sIdx ? "active" : ""}" data-dk-go="${i}">
                      <span class="deck-thumb-num">${String(i + 1).padStart(2, "0")}</span>
                      <span class="deck-thumb-title">${esc(sl.title)}</span>
                    </button>`
                  )
                  .join("")}
                <button type="button" class="btn" id="dk-add-slide" style="margin-top:4px;font-size:11.5px;height:28px">+ Add Slide</button>
              </div>
              <div class="deck-stage-wrap">
                <div class="deck-slide-canvas">
                  ${
                    state.deckEditing
                      ? `<div style="display:flex;flex-direction:column;gap:8px;height:100%">
                          <div class="deck-slide-kicker">Editing Slide ${sIdx + 1} / ${slides.length}</div>
                          <input id="dk-ed-title" class="input" value="${esc(slide.title)}" placeholder="Slide title…" />
                          <textarea id="dk-ed-bullets" class="input" style="flex:1;min-height:110px;padding:8px 10px;resize:none;line-height:1.45" placeholder="One bullet per line…">${esc((slide.bullets || []).join("\n"))}</textarea>
                          <input id="dk-ed-note" class="input" value="${esc(slide.note || "")}" placeholder="Presenter note…" />
                          <div class="row gap-6" style="justify-content:flex-end">
                            <button type="button" class="btn" id="dk-ed-cancel">Cancel</button>
                            <button type="button" class="btn btn-primary" id="dk-ed-save">Save Slide</button>
                          </div>
                        </div>`
                      : `<div>
                          <div class="deck-slide-kicker">${esc(activeDeck.subtitle)} · Slide ${String(sIdx + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}</div>
                          <h3>${esc(slide.title)}</h3>
                          <ul>${(slide.bullets || []).map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
                        </div>
                        <div class="deck-note-bar">${esc(slide.note || "Presenter Note")}</div>`
                  }
                </div>
                <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
                  <div class="row gap-6">
                    <button type="button" class="btn" id="dk-prev" ${sIdx <= 0 ? "disabled" : ""}>← Prev</button>
                    <button type="button" class="btn" id="dk-next" ${sIdx >= slides.length - 1 ? "disabled" : ""}>Next →</button>
                    <button type="button" class="btn ${state.deckPresenting ? "btn-primary" : ""}" id="dk-present">${state.deckPresenting ? "Exit Present" : "Present"}</button>
                  </div>
                  <div class="row gap-6 deck-hide-present">
                    <div class="deck-accent-dots" title="Deck Accent Color">
                      ${swatches.slice(1).map((sw) => `<button type="button" class="deck-accent-dot ${sw.hex.toUpperCase() === accent.toUpperCase() ? "active" : ""}" style="background:${esc(sw.hex)}" data-dk-acc="${esc(sw.hex)}"></button>`).join("")}
                    </div>
                    <button type="button" class="btn" id="dk-edit">${state.deckEditing ? "Done" : "Edit Slide"}</button>
                    <button type="button" class="btn" id="dk-copy">Copy MD</button>
                    <button type="button" class="btn btn-danger" id="dk-del">Delete</button>
                  </div>
                </div>
              </div>
            </div>`
          : `<div class="card-sub" style="padding:36px;text-align:center">Enter a topic or click <strong>Create Deck</strong> to turn open tabs into clean widescreen slides.</div>`
      }
    </div>`;

    const closeDecks = () => {
      state.deckEditing = false;
      state.deckPresenting = false;
      closeAllModals();
    };
    layer.querySelector("#dk-x")?.addEventListener("click", closeDecks);
    const genDeck = () => {
      state.deckSlideIdx = 0;
      state.deckEditing = false;
      post({ type: "generate_deck", topic: layer.querySelector("#dk-topic")?.value || "" });
    };
    layer.querySelector("#dk-gen")?.addEventListener("click", genDeck);
    layer.querySelector("#dk-topic")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") genDeck();
    });
    layer.querySelectorAll("[data-dk-sel]").forEach((b) => {
      b.onclick = () => {
        state.activeDeckId = b.dataset.dkSel;
        state.deckSlideIdx = 0;
        state.deckEditing = false;
        renderDecksModal(s, layer);
      };
    });
    layer.querySelectorAll("[data-dk-go]").forEach((b) => {
      b.onclick = () => {
        state.deckSlideIdx = Number(b.dataset.dkGo || 0);
        state.deckEditing = false;
        renderDecksModal(s, layer);
      };
    });
    layer.querySelector("#dk-add-slide")?.addEventListener("click", () => {
      state.deckSlideIdx = slides.length;
      state.deckEditing = false;
      post({ type: "update_deck", deckId: activeDeck.id, addSlide: true });
    });
    layer.querySelector("#dk-prev")?.addEventListener("click", () => {
      state.deckSlideIdx = Math.max(0, sIdx - 1);
      state.deckEditing = false;
      renderDecksModal(s, layer);
    });
    layer.querySelector("#dk-next")?.addEventListener("click", () => {
      state.deckSlideIdx = Math.min(slides.length - 1, sIdx + 1);
      state.deckEditing = false;
      renderDecksModal(s, layer);
    });
    layer.querySelector("#dk-present")?.addEventListener("click", () => {
      state.deckPresenting = !state.deckPresenting;
      state.deckEditing = false;
      renderDecksModal(s, layer);
    });
    layer.querySelector("#dk-edit")?.addEventListener("click", () => {
      state.deckEditing = !state.deckEditing;
      renderDecksModal(s, layer);
    });
    layer.querySelector("#dk-ed-cancel")?.addEventListener("click", () => {
      state.deckEditing = false;
      renderDecksModal(s, layer);
    });
    layer.querySelector("#dk-ed-save")?.addEventListener("click", () => {
      const title = layer.querySelector("#dk-ed-title")?.value?.trim() || slide.title;
      const bullets = (layer.querySelector("#dk-ed-bullets")?.value || "").split("\n").map((x) => x.trim()).filter(Boolean);
      const note = layer.querySelector("#dk-ed-note")?.value?.trim() || "";
      state.deckEditing = false;
      post({ type: "update_deck", deckId: activeDeck.id, slideIndex: sIdx, title, bullets, note });
    });
    layer.querySelectorAll("[data-dk-acc]").forEach((b) => {
      b.onclick = () => post({ type: "update_deck", deckId: activeDeck.id, accentHex: b.dataset.dkAcc });
    });
    layer.querySelector("#dk-copy")?.addEventListener("click", (ev) => {
      const md = `# ${activeDeck.title}\n\n` + slides.map((sl, i) => `## ${i + 1}. ${sl.title}\n` + sl.bullets.map((x) => `- ${x}`).join("\n")).join("\n\n");
      navigator.clipboard?.writeText(md).catch(() => {});
      ev.target.textContent = "Copied ✓";
      setTimeout(() => { if (ev.target) ev.target.textContent = "Copy MD"; }, 1400);
    });
    layer.querySelector("#dk-del")?.addEventListener("click", () => {
      state.deckEditing = false;
      state.deckPresenting = false;
      post({ type: "delete_deck", deckId: activeDeck.id });
    });
    layer.onclick = (e) => { if (e.target === layer) closeDecks(); };
  }

  function renderLinkRulesModal(s, layer) {
    if (!state.linkRulesDraft) {
      const existing = s.settings.spaceLinkRoutes || [];
      state.linkRulesDraft = existing.length
        ? existing.map((r) => ({ site: r.site || "", matchMode: r.matchMode || "contains", spaceId: r.spaceId || s.activeSpaceId }))
        : [{ site: "github", matchMode: "contains", spaceId: s.spaces?.[s.spaces.length - 1]?.id || s.activeSpaceId }];
    }
    const rules = state.linkRulesDraft;
    const spaces = s.spaces || [];

    layer.innerHTML = `<div class="modal-card linkrules-card">
      <div class="row" style="justify-content:space-between">
        <div>
          <strong style="font-size:16px">Link Rules</strong>
          <div class="card-sub">Send every matching domain automatically to the right Space</div>
        </div>
        <button type="button" class="btn" id="lr-add">${icon("plus")}<span>Add Rule</span></button>
      </div>
      <div class="linkrules-list">
        ${rules.length === 0
          ? `<div class="card-sub" style="padding:18px;text-align:center">No link rules yet. Click "+ Add Rule" to create one.</div>`
          : rules
              .map(
                (r, i) => `
          <div class="lr-row" data-lr-idx="${i}">
            <div class="lr-line">
              <span class="lr-lbl">${icon("link")}<span>Domain</span></span>
              <select class="select" data-lr-mode="${i}">
                <option value="contains" ${r.matchMode === "contains" ? "selected" : ""}>contains</option>
                <option value="equals" ${r.matchMode === "equals" ? "selected" : ""}>equals</option>
                <option value="startsWith" ${r.matchMode === "startsWith" ? "selected" : ""}>starts with</option>
                <option value="endsWith" ${r.matchMode === "endsWith" ? "selected" : ""}>ends with</option>
              </select>
              <input class="input" style="flex:1" data-lr-site="${i}" value="${esc(r.site)}" placeholder="e.g. github or youtube.com" />
              <button type="button" class="icon-btn" data-lr-rm="${i}" title="Remove rule">${icon("close")}</button>
            </div>
            <div class="lr-line">
              <span class="lr-lbl" style="padding-left:6px">Open in</span>
              <select class="select" style="flex:1" data-lr-sp="${i}">
                ${spaces.map((sp) => `<option value="${sp.id}" ${sp.id === r.spaceId ? "selected" : ""}>● ${esc(sp.name)}</option>`).join("")}
              </select>
            </div>
          </div>`
              )
              .join("")}
      </div>
      <div class="row" style="justify-content:flex-end;gap:8px">
        <button type="button" class="btn" id="lr-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="lr-save">Save</button>
      </div>
    </div>`;

    layer.querySelector("#lr-add").onclick = () => {
      rules.push({ site: "", matchMode: "contains", spaceId: spaces[0]?.id || s.activeSpaceId });
      renderLinkRulesModal(s, layer);
    };
    layer.querySelectorAll("[data-lr-mode]").forEach((sel) => {
      sel.onchange = () => { rules[Number(sel.dataset.lrMode)].matchMode = sel.value; };
    });
    layer.querySelectorAll("[data-lr-site]").forEach((inp) => {
      inp.oninput = () => { rules[Number(inp.dataset.lrSite)].site = inp.value; };
    });
    layer.querySelectorAll("[data-lr-sp]").forEach((sel) => {
      sel.onchange = () => { rules[Number(sel.dataset.lrSp)].spaceId = sel.value; };
    });
    layer.querySelectorAll("[data-lr-rm]").forEach((btn) => {
      btn.onclick = () => {
        rules.splice(Number(btn.dataset.lrRm), 1);
        renderLinkRulesModal(s, layer);
      };
    });
    layer.querySelector("#lr-cancel").onclick = closeAllModals;
    layer.querySelector("#lr-save").onclick = () => {
      post({ type: "save_link_rules", rules });
      closeAllModals();
    };
    layer.onclick = (e) => { if (e.target === layer) closeAllModals(); };
  }

  function renderSiteCardModal(s, layer) {
    const activeTab = s.tabs.find((t) => t.id === s.activeTabId);
    const host = hostOf(activeTab?.url) || "Current Page";
    const blockedCount = (activeTab && s.blockedCounts?.[activeTab.id]) || 0;
    const shieldOff = (s.settings.shieldDisabledHosts || []).some((h) => h.toLowerCase() === host.toLowerCase());
    const duskOff = (s.settings.duskDisabledHosts || []).some((h) => h.toLowerCase() === host.toLowerCase());
    layer.innerHTML = `
      <div class="modal-card">
        <div class="row" style="justify-content:space-between;margin-bottom:12px">
          <div class="row gap-8">${icon("shield")}<strong>${esc(host)}</strong></div>
          <button class="icon-btn" id="sc-x">${icon("close")}</button>
        </div>
        <div class="card-group" style="margin:0">
          <div class="card-row"><div><div class="card-label">Shield Ad & Tracker Blocker</div><div class="card-sub">Blocked on this page: ${blockedCount} ads & trackers</div></div><button class="toggle ${s.settings.shieldEnabled && !shieldOff ? "on" : ""}" id="sc-shield"></button></div>
          <div class="card-row"><div><div class="card-label">Dusk Darkening for Site</div></div><button class="toggle ${!duskOff ? "on" : ""}" id="sc-dusk"></button></div>
          <div class="card-row"><div><div class="card-label">Hide Page Elements (Site Veil)</div></div><button class="btn" id="sc-veil">${s.curtainActive ? "Finish Picking" : "Pick Element…"}</button></div>
          <div class="card-row"><div><div class="card-label">Developer Tools</div></div><button class="btn" id="sc-dev">Open Inspector (F12)</button></div>
        </div>
      </div>`;
    layer.querySelector("#sc-x").onclick = closeAllModals;
    layer.querySelector("#sc-shield").onclick = () => post({ type: "toggle_shield_host", host });
    layer.querySelector("#sc-dusk").onclick = () => post({ type: "toggle_dusk_host", host });
    layer.querySelector("#sc-veil").onclick = () => { post({ type: "toggle_curtain" }); closeAllModals(); };
    layer.querySelector("#sc-dev").onclick = () => { post({ type: "trigger_command", commandId: "view.inspector" }); closeAllModals(); };
    layer.onclick = (e) => { if (e.target === layer) closeAllModals(); };
  }

  function renderMainMenuModal(s, layer) {
    const entries = [
      ["New Tab", "Ctrl+T", "file.newTab", "plus"],
      ["New Private Tab", "Ctrl+Shift+N", "file.newPrivateTab", "private"],
      ["Split Current Page", "Ctrl+Alt+N", "tabs.split", "split"],
      ["Reopen Closed Tab", "Ctrl+Shift+T", "file.reopen", "reload"],
      ["Find on Page…", "Ctrl+F", "edit.find", "search"],
      ["Reading Mode", "Ctrl+Shift+E", "view.reader", "reader"],
      ["Float Video", "Ctrl+Shift+P", "view.float", "pip"],
      ["History", "", "__nav:search://history", "history"],
      ["Bookmarks", "", "__nav:search://bookmarks", "bookmark"],
      ["Downloads", "", "__nav:search://downloads", "downloads"],
      ["Archived Tabs", "", "__nav:search://archive", "archive"],
      ["Passwords", "", "__nav:search://passwords", "key"],
      ["Bring Things Over…", "", "__nav:search://importing", "importIcon"],
      ["Export as PDF…", "", "file.exportPDF", "link"],
      ["What's New…", "", "about.notes", "ai"],
      ["Setup & Tutorial Wizard…", "", "__modal:welcome", "ai"],
      ["Load Demo Sidebar Items", "", "__msg:load_demo_workspace", "folder"],
      ["Meetings & Split Presets…", "", "__modal:workspacehub", "split"],
      ["Decks Studio…", "", "__modal:decks", "reader"],
      ["Link Rules…", "", "__modal:linkrules", "link"],
      ["Settings…", "Ctrl+,", "app.settings", "settings"],
    ];
    layer.innerHTML = `<div class="modal-card" style="width:290px;padding:8px">
      ${entries.map(([lbl, sc, act, ic]) => `<button class="ctx-item" data-menu-act="${act}">${icon(ic)}<span style="flex:1">${lbl}</span><span style="font-size:11px;color:var(--text-muted)">${sc}</span></button>`).join("")}
    </div>`;
    layer.querySelectorAll("[data-menu-act]").forEach((b) =>
      b.onclick = () => {
        const a = b.dataset.menuAct;
        if (a.startsWith("__nav:")) {
          post({ type: "navigate", input: a.slice(6), newTab: true });
          closeAllModals();
        } else if (a.startsWith("__msg:")) {
          post({ type: a.slice(6) });
          closeAllModals();
        } else if (a.startsWith("__modal:")) {
          openModal(a.slice(8));
        } else {
          post({ type: "trigger_command", commandId: a });
          closeAllModals();
        }
      }
    );
    layer.onclick = (e) => { if (e.target === layer) closeAllModals(); };
  }

  function renderDownloadsModal(s, layer) {
    layer.innerHTML = `<div class="modal-card">
      <div class="row" style="justify-content:space-between;margin-bottom:10px">
        <strong>Downloads</strong>
        <div class="row gap-6">
          <button class="btn" id="dlp-all">View All</button>
          <button class="icon-btn" id="dlp-x">${icon("close")}</button>
        </div>
      </div>
      <div class="card-group" style="margin:0">
        ${(s.downloads || []).slice(0, 8).map((d) => `<div class="card-row"><div style="min-width:0;flex:1"><div class="card-label">${esc(d.fileName)}</div><div class="card-sub">${esc(d.state)}${d.totalBytes ? ` · ${Math.min(100, Math.round((d.completedBytes / d.totalBytes) * 100))}%` : ""}</div>${arcProgressBarHtml(d.completedBytes, d.totalBytes, d.state)}</div><button class="btn" data-dlp-open="${d.id}">Open</button></div>`).join("") || `<div class="card-row"><span class="card-sub">No recent downloads.</span></div>`}
      </div>
    </div>`;
    layer.querySelector("#dlp-x").onclick = closeAllModals;
    layer.querySelector("#dlp-all").onclick = () => { post({ type: "navigate", input: "search://downloads", newTab: true }); closeAllModals(); };
    layer.querySelectorAll("[data-dlp-open]").forEach((b) => b.onclick = () => post({ type: "download_open", id: b.dataset.dlpOpen }));
    layer.onclick = (e) => { if (e.target === layer) closeAllModals(); };
  }

  function renderThemesModal(s, layer) {
    const sets = s.settings;
    let extraControls = "";
    if (sets.homeTheme === "gradient") {
      extraControls = `
        <div style="margin-bottom:8px">
          <div class="card-sub" style="margin-bottom:4px">Gradient Preset</div>
          <div class="theme-swatch-row">
            ${HOME_GRADIENTS.map(([id, nm, pair]) => `<button type="button" class="theme-swatch-dot ${sets.homeGradientPreset === id ? "active" : ""}" data-grad-pick="${id}" title="${nm}" style="background:linear-gradient(135deg,${pair[0]},${pair[1]})"></button>`).join("")}
          </div>
        </div>`;
    } else if (sets.homeTheme === "solid") {
      extraControls = `
        <div style="margin-bottom:8px">
          <div class="card-sub" style="margin-bottom:4px">Solid Colour</div>
          <div class="theme-swatch-row">
            ${HOME_SOLID_SWATCHES.map((hex) => `<button type="button" class="theme-swatch-dot ${(sets.homeSolidHex || "#1E293B").toUpperCase() === hex ? "active" : ""}" data-solid-pick="${hex}" title="${hex}" style="background:${hex}"></button>`).join("")}
            <input type="color" id="th-solid-custom" value="${esc(sets.homeSolidHex || "#1E293B")}" style="width:28px;height:24px;border:none;background:transparent;cursor:pointer" title="Custom Color" />
          </div>
        </div>`;
    } else if (sets.homeTheme === "stickers") {
      const packs = [["space", "Space"], ["ocean", "Ocean"], ["jungle", "Jungle"], ["music", "Music"], ["retroTech", "Retro"], ["search", "Search"]];
      extraControls = `
        <div style="margin-bottom:8px">
          <div class="card-sub" style="margin-bottom:4px">Sticker Pack</div>
          <div class="theme-swatch-row">
            ${packs.map(([id, nm]) => `<button type="button" class="btn ${(sets.homeStickerPack || "space") === id ? "btn-primary" : ""}" data-pack-pick="${id}">${nm}</button>`).join("")}
          </div>
        </div>`;
    }

    layer.innerHTML = `<div class="modal-card theme-drawer-card">
      <div class="row" style="justify-content:space-between;margin-bottom:12px">
        <div>
          <strong style="font-size:15px">Home Theme</strong>
          <div class="card-sub">${HOME_THEMES.length} atmospheric scenes, meshes, gradients & surfaces</div>
        </div>
        <button class="icon-btn" id="th-x">${icon("close")}</button>
      </div>
      <div class="theme-gallery">
        ${HOME_THEMES.map(([id, nm]) => `
          <button type="button" class="theme-card ${sets.homeTheme === id ? "active" : ""}" data-th-pick="${id}">
            <div class="theme-thumb">${buildHomeBackdropHtml(sets, id, 0.92)}</div>
            <span class="theme-card-name">${nm}</span>
          </button>`).join("")}
      </div>
      ${extraControls}
      <div class="card-row" style="padding:8px 0 0;border:none">
        <span style="font-size:12.5px;color:var(--text-secondary)">Intensity</span>
        <input id="th-int" class="appearance-slider" type="range" min="0.1" max="1.0" step="0.02" value="${sets.homeIntensity ?? 0.65}" />
      </div>
    </div>`;
    layer.querySelector("#th-x").onclick = closeAllModals;
    layer.querySelectorAll("[data-th-pick]").forEach((b) =>
      b.onclick = () => post({ type: "update_settings", patch: { homeTheme: b.dataset.thPick } })
    );
    layer.querySelectorAll("[data-grad-pick]").forEach((b) =>
      b.onclick = () => post({ type: "update_settings", patch: { homeGradientPreset: b.dataset.gradPick } })
    );
    layer.querySelectorAll("[data-solid-pick]").forEach((b) =>
      b.onclick = () => post({ type: "update_settings", patch: { homeSolidHex: b.dataset.solidPick } })
    );
    layer.querySelector("#th-solid-custom")?.addEventListener("change", (e) =>
      post({ type: "update_settings", patch: { homeSolidHex: e.target.value } })
    );
    layer.querySelectorAll("[data-pack-pick]").forEach((b) =>
      b.onclick = () => post({ type: "update_settings", patch: { homeStickerPack: b.dataset.packPick } })
    );
    const intInp = layer.querySelector("#th-int");
    intInp.oninput = (e) => {
      const bg = document.querySelector("#home-view .home-backdrop-svg");
      if (bg) bg.style.opacity = e.target.value;
    };
    intInp.onchange = (e) => {
      post({ type: "update_settings", patch: { homeIntensity: Number(e.target.value) } });
    };
    layer.onclick = (e) => { if (e.target === layer) closeAllModals(); };
  }

  function renderWelcomeModal(s, layer) {
    const sets = s.settings;
    const isLight = document.documentElement.dataset.look === "light";
    if (state.welcomeTimer) {
      clearInterval(state.welcomeTimer);
      state.welcomeTimer = null;
    }
    const step = Math.max(0, Math.min(4, state.welcomeStep || 0));
    const stepNames = ["1. Look", "2. Glass & Bar", "3. Spaces", "4. Shield & AI", "5. Tour"];
    const pct = Math.round(((step + 1) / stepNames.length) * 100);

    let stepBody = "";
    if (step === 0) {
      stepBody = `
        <h2 style="font:700 22px/1.15 var(--font-ui);letter-spacing:-0.02em">Welcome to BrexSearch</h2>
        <p style="font-size:12.5px;color:var(--text-secondary);max-width:440px;line-height:1.5">
          Let's tailor your fast native Windows browser in 5 quick steps. Pick your window theme, hero style, or import bookmarks from your previous browser.
        </p>
        <div class="welcome-look-row" style="width:100%;max-width:420px">
          <button type="button" class="btn ${!isLight ? "btn-primary" : ""}" id="wel-look-dark" style="justify-content:center;height:34px">Midnight Dark</button>
          <button type="button" class="btn ${isLight ? "btn-primary" : ""}" id="wel-look-light" style="justify-content:center;height:34px">GhostWhite Light</button>
        </div>
        <div class="wizard-feature-grid">
          <button type="button" class="wizard-feature-tile" id="wel-horizon" style="cursor:pointer;border-color:${sets.homeTheme === "horizonBlue" ? "var(--accent)" : "var(--border-subtle)"}">
            <strong style="font-size:12.5px">Horizon Blue Hero ${sets.homeTheme === "horizonBlue" ? "✓" : ""}</strong>
            <span style="font-size:11px;color:var(--text-muted)">Vibrant indigo horizon + clean white composer card on New Tab</span>
          </button>
          <button type="button" class="wizard-feature-tile" id="wel-import" style="cursor:pointer">
            <strong style="font-size:12.5px">Import Browsers…</strong>
            <span style="font-size:11px;color:var(--text-muted)">Bring bookmarks, favorites &amp; folders from Chrome, Edge, or Arc</span>
          </button>
        </div>`;
    } else if (step === 1) {
      stepBody = `
        <h2 style="font:700 20px/1.15 var(--font-ui)">Glass Popups, Split Search &amp; Footer</h2>
        <p style="font-size:12.5px;color:var(--text-secondary);max-width:460px;line-height:1.5">
          Choose how + New Tab, Split View, and your frosted sidebar behave every day.
        </p>
        <div class="card-group" style="width:100%;margin:4px 0;text-align:left">
          <div class="card-row">
            <div><div class="card-label">New Tab opens glass Search popup</div><div class="card-sub">Pressing + New Tab or Ctrl+T opens a smoked frosted search box right away.</div></div>
            <button type="button" class="toggle ${sets.newTabOpensOmnibox ? "on" : ""}" id="wel-tog-omni-nt"></button>
          </div>
          <div class="card-row">
            <div><div class="card-label">Split Screen prompts Search</div><div class="card-sub">Opening Split View opens an interactive Search pane for the second website.</div></div>
            <button type="button" class="toggle ${sets.splitOpensSearch ? "on" : ""}" id="wel-tog-split-search"></button>
          </div>
          <div class="card-row">
            <div><div class="card-label">Sidebar footer Home &amp; Bookmarks</div><div class="card-sub">Frosted translucent sidebar with quick Home &amp; Bookmarks buttons at bottom-left.</div></div>
            <button type="button" class="toggle ${sets.sidebarFooterHomeBookmarks ? "on" : ""}" id="wel-tog-sb-footer"></button>
          </div>
          <div class="card-row">
            <div><div class="card-label">Arc-style Sidebar Preset</div><div class="card-sub">Left sidebar, Peek links on Shift+Click, and floating picture-in-picture video.</div></div>
            <button type="button" class="btn" id="wel-arc">Apply Preset</button>
          </div>
        </div>`;
    } else if (step === 2) {
      stepBody = `
        <h2 style="font:700 20px/1.15 var(--font-ui)">Spaces, Color Dial &amp; Tab Groups</h2>
        <p style="font-size:12.5px;color:var(--text-secondary);max-width:460px;line-height:1.5">
          Keep Work and Personal cleanly separated. Click the Space pill at the top-left of your sidebar anytime to spin the color dial (1–11), drag tabs onto folders to nest Tab Groups, or route links automatically via Link Rules.
        </p>
        <div class="wizard-feature-grid">
          <div class="wizard-feature-tile">
            <strong style="font-size:12.5px">Favorite Grid + Wide Pins</strong>
            <span style="font-size:11px;color:var(--text-muted)">Click the + tile above your sidebar to pin up to 12 Favorite boxes, or right-click any tab to pin as a row.</span>
          </div>
          <div class="wizard-feature-tile">
            <strong style="font-size:12.5px">Nested Groups &amp; Link Rules</strong>
            <span style="font-size:11px;color:var(--text-muted)">Drag a Tab Group into another group to nest it, and click the link icon to auto-route GitHub/Notion links.</span>
          </div>
        </div>
        <button type="button" class="btn" id="wel-demo" style="margin-top:2px">Load Sample Favorites, Folder &amp; Group</button>`;
    } else if (step === 3) {
      stepBody = `
        <h2 style="font:700 20px/1.15 var(--font-ui)">Built-in Ad Blocker &amp; AI Assistant</h2>
        <p style="font-size:12.5px;color:var(--text-secondary);max-width:460px;line-height:1.5">
          BrexSearch ships with Shield tracker blocking, Dusk darkening for bright pages, and an integrated page-aware AI Assistant (using encrypted Windows DPAPI key storage).
        </p>
        <div class="card-group" style="width:100%;margin:4px 0;text-align:left">
          <div class="card-row">
            <div><div class="card-label">Shield Privacy &amp; Ad Blocker</div><div class="card-sub">Block trackers and ad scripts cleanly per site.</div></div>
            <button type="button" class="toggle ${sets.shieldEnabled ? "on" : ""}" id="wel-tog-shield"></button>
          </div>
          <div class="card-row">
            <div><div class="card-label">Dusk Dark Mode on Bright Pages</div><div class="card-sub">Automatically softens glaring white websites in dark mode.</div></div>
            <button type="button" class="toggle ${sets.darkenLightPages ? "on" : ""}" id="wel-tog-dusk"></button>
          </div>
          <div class="card-row">
            <div><div class="card-label">AI Assistant Side Panel</div><div class="card-sub">Summarize pages or ask questions with Local AI, Gemini, OpenAI, or Claude.</div></div>
            <button type="button" class="btn" id="wel-ai-settings">Configure AI Keys</button>
          </div>
        </div>`;
    } else {
      stepBody = `
        <h2 style="font:700 20px/1.15 var(--font-ui)">Quick Tour &amp; Power Shortcuts</h2>
        <p style="font-size:12.5px;color:var(--text-secondary);max-width:460px;line-height:1.5">
          You're all set! Keep these quick gestures handy (you can re-open this Setup Wizard anytime from the menu or Settings &rsaquo; General).
        </p>
        <div class="wizard-feature-grid">
          <div class="wizard-feature-tile"><span class="wizard-shortcut-kbd">Ctrl + L / Ctrl + T</span><strong style="font-size:12px">Frosted Glass Omnibox</strong><span style="font-size:11px;color:var(--text-muted)">Jump to tabs, search, or run &gt;commands</span></div>
          <div class="wizard-feature-tile"><span class="wizard-shortcut-kbd">Shift + Click</span><strong style="font-size:12px">Quick Link Peek</strong><span style="font-size:11px;color:var(--text-muted)">Preview links cleanly without leaving your page</span></div>
          <div class="wizard-feature-tile"><span class="wizard-shortcut-kbd">Alt + Click / Ctrl+Alt+N</span><strong style="font-size:12px">Instant Split Search</strong><span style="font-size:11px;color:var(--text-muted)">Compare docs or videos side-by-side</span></div>
          <div class="wizard-feature-tile"><span class="wizard-shortcut-kbd">Ctrl + S</span><strong style="font-size:12px">Fold / Reveal Sidebar</strong><span style="font-size:11px;color:var(--text-muted)">Focus edge-to-edge whenever you want</span></div>
        </div>
        <button type="button" class="btn" id="wel-default">Set BrexSearch as Default Browser</button>`;
    }

    layer.innerHTML = `<div class="modal-card wizard-card">
      <div class="wizard-stepper">
        ${stepNames.map((nm, i) => `<button type="button" class="wizard-step-pill ${i === step ? "active" : i < step ? "done" : ""}" data-wiz-step="${i}">${nm}</button>`).join("")}
      </div>
      <div class="arc-progress-track" style="margin-bottom:14px"><div class="arc-progress-fill" id="wel-prog" style="width:${pct}%"></div></div>
      <div class="welcome-stack" style="gap:12px">
        <div class="welcome-squircle" style="width:46px;height:46px;border-radius:12px;color:var(--text-primary)">${LOGOMARK_SVG.replace("<svg ", '<svg style="width:36px;height:17px" ')}</div>
        ${stepBody}
        <div class="row" style="width:100%;justify-content:space-between;margin-top:8px;padding-top:10px;border-top:1px solid var(--border-subtle)">
          <div class="row gap-6">
            ${step > 0 ? `<button type="button" class="btn" id="wel-prev">Back</button>` : `<button type="button" class="btn" id="wel-skip">Skip Setup</button>`}
          </div>
          <div class="row gap-8">
            <span style="font-size:11px;color:var(--text-muted)">Step ${step + 1} of ${stepNames.length}</span>
            ${
              step < stepNames.length - 1
                ? `<button type="button" class="btn btn-primary" id="wel-next" style="height:32px;padding:0 16px">Next &rsaquo;</button>`
                : `<button type="button" class="btn btn-primary" id="wel-start" style="height:32px;padding:0 18px">Start Browsing</button>`
            }
          </div>
        </div>
      </div>
    </div>`;

    layer.querySelectorAll("[data-wiz-step]").forEach((b) =>
      b.onclick = () => {
        state.welcomeStep = Number(b.dataset.wizStep) || 0;
        renderWelcomeModal(state.s || s, layer);
      }
    );
    layer.querySelector("#wel-prev")?.addEventListener("click", () => {
      state.welcomeStep = Math.max(0, step - 1);
      renderWelcomeModal(state.s || s, layer);
    });
    layer.querySelector("#wel-next")?.addEventListener("click", () => {
      state.welcomeStep = Math.min(4, step + 1);
      renderWelcomeModal(state.s || s, layer);
    });
    layer.querySelector("#wel-skip")?.addEventListener("click", () => {
      post({ type: "update_settings", patch: { welcomed: true } });
      closeAllModals();
    });
    layer.querySelector("#wel-start")?.addEventListener("click", () => {
      post({ type: "update_settings", patch: { welcomed: true } });
      closeAllModals();
    });

    // Step-specific controls
    layer.querySelector("#wel-look-dark")?.addEventListener("click", () => post({ type: "update_settings", patch: { look: "dark" } }));
    layer.querySelector("#wel-look-light")?.addEventListener("click", () => post({ type: "update_settings", patch: { look: "light" } }));
    layer.querySelector("#wel-horizon")?.addEventListener("click", () => post({ type: "update_settings", patch: { homeTheme: "horizonBlue" } }));
    layer.querySelector("#wel-import")?.addEventListener("click", () => {
      post({ type: "update_settings", patch: { welcomed: true } });
      post({ type: "navigate", input: "search://importing" });
      closeAllModals();
    });
    layer.querySelector("#wel-tog-omni-nt")?.addEventListener("click", () => post({ type: "update_settings", patch: { newTabOpensOmnibox: !sets.newTabOpensOmnibox } }));
    layer.querySelector("#wel-tog-split-search")?.addEventListener("click", () => post({ type: "update_settings", patch: { splitOpensSearch: !sets.splitOpensSearch } }));
    layer.querySelector("#wel-tog-sb-footer")?.addEventListener("click", () => post({ type: "update_settings", patch: { sidebarFooterHomeBookmarks: !sets.sidebarFooterHomeBookmarks } }));
    layer.querySelector("#wel-arc")?.addEventListener("click", () => post({ type: "apply_arc_preset" }));
    layer.querySelector("#wel-demo")?.addEventListener("click", () => {
      post({ type: "load_demo_workspace" });
      const b = layer.querySelector("#wel-demo");
      if (b) b.textContent = "Sample Items Added ✓";
    });
    layer.querySelector("#wel-tog-shield")?.addEventListener("click", () => post({ type: "update_settings", patch: { shieldEnabled: !sets.shieldEnabled } }));
    layer.querySelector("#wel-tog-dusk")?.addEventListener("click", () => post({ type: "update_settings", patch: { darkenLightPages: !sets.darkenLightPages } }));
    layer.querySelector("#wel-ai-settings")?.addEventListener("click", () => {
      post({ type: "update_settings", patch: { welcomed: true } });
      state.settingsCat = "ai";
      post({ type: "navigate", input: "search://settings" });
      closeAllModals();
    });
    layer.querySelector("#wel-default")?.addEventListener("click", () => post({ type: "set_default_browser" }));
    layer.onclick = (e) => {
      if (e.target === layer) closeAllModals();
    };
  }

  function renderConsentModal(s, layer) {
    const q = s.consentQueue?.[0];
    if (!q) { closeAllModals(); return; }
    layer.innerHTML = `<div class="modal-card">
      <h3 style="margin-bottom:8px">Coding Agent Connection Request</h3>
      <p style="color:var(--text-secondary);margin-bottom:10px"><strong>${esc(q.clientName)}</strong> (${esc(q.verificationStatus)}) wants to control BrexSearch.</p>
      <div style="font-size:11px;color:var(--text-muted);margin-bottom:12px;word-break:break-all">${esc(q.executablePath)}</div>
      <label class="row gap-6" style="margin-bottom:14px"><input type="checkbox" id="c-see-tabs" /><span>Allow agent to list my existing open tabs</span></label>
      <div class="row gap-8" style="justify-content:flex-end">
        <button class="btn btn-danger" id="c-deny">Deny</button>
        <button class="btn" id="c-once">Allow Once</button>
        <button class="btn btn-primary" id="c-always">Always Allow</button>
      </div>
    </div>`;
    const send = (decision) => {
      const canSeeOpenTabs = Boolean(layer.querySelector("#c-see-tabs").checked);
      post({ type: "respond_agent_consent", requestId: q.requestId, decision, canSeeOpenTabs });
      closeAllModals();
    };
    layer.querySelector("#c-deny").onclick = () => send("deny");
    layer.querySelector("#c-once").onclick = () => send("once");
    layer.querySelector("#c-always").onclick = () => send("always");
  }

  function renderQuitModal(layer) {
    layer.innerHTML = `<div class="modal-card" style="width:380px;border-radius:12px">
      <h3 style="margin-bottom:8px">Sure you want to quit BrexSearch?</h3>
      <p style="color:var(--text-secondary);margin-bottom:16px">All open Spaces, tabs, and session state are saved automatically for next launch.</p>
      <div class="row gap-8" style="justify-content:flex-end">
        <button class="btn" id="q-cancel">Nevermind</button>
        <button class="btn btn-danger" id="q-yes">Quit</button>
      </div>
    </div>`;
    layer.querySelector("#q-cancel").onclick = closeAllModals;
    layer.querySelector("#q-yes").onclick = () => post({ type: "quit_confirmed" });
  }

  function showTabContextMenu(x, y, tabId) {
    const s = state.s;
    const t = s.tabs.find((x) => x.id === tabId);
    if (!t) return;
    const cm = document.getElementById("context-menu");
    const menuW = 204;
    const sbRect = document.getElementById("sidebar")?.getBoundingClientRect();
    let left = Math.min(x, window.innerWidth - menuW - 8);
    let overlapsStage = true;
    if (s.settings.tabsLayout === "left" && sbRect && x < sbRect.right + 8 && sbRect.width >= menuW + 14) {
      left = Math.max(6, Math.min(x, Math.floor(sbRect.right - menuW - 6)));
      overlapsStage = false;
    }
    cm.style.left = `${left}px`;
    cm.style.top = `${Math.max(8, Math.min(y, window.innerHeight - 360))}px`;
    cm.classList.remove("hidden");
    state.contextMenuOpen = overlapsStage;
    cm.innerHTML = `
      <button class="ctx-item" data-ca="pin">${icon("pin")}<span>${t.isPinned ? "Unpin Tab" : "Pin to Favorites"}</span></button>
      <button class="ctx-item" data-ca="pinrow">${icon("layers")}<span>${t.isPinned ? (t.isPinRow ? "Pin as Favorite Tile" : "Pin as Wide Row") : "Pin as Wide Row"}</span></button>
      <button class="ctx-item" data-ca="mute">${icon(t.isMuted ? "volume" : "muted")}<span>${t.isMuted ? "Unmute Audio" : "Mute Audio"}</span></button>
      ${t.url && !t.url.startsWith("search://") && !t.isSleeping ? `<button class="ctx-item" data-ca="sleep">${icon("moon")}<span>Put to Sleep</span></button>` : ""}
      <button class="ctx-item" data-ca="rename">${icon("reader")}<span>Rename…</span></button>
      ${t.url ? `<button class="ctx-item" data-ca="copy">${icon("link")}<span>Copy Address</span></button>` : ""}
      <button class="ctx-item" data-ca="dup">${icon("layers")}<span>Duplicate</span></button>
      <button class="ctx-item" data-ca="group">${icon("folder")}<span>Add to New Group…</span></button>
      <button class="ctx-item" data-ca="split">${icon("split")}<span>Split with New Tab</span></button>
      ${s.spaces.length > 1 ? `<div class="ctx-sep"></div>` + s.spaces.filter((sp) => sp.id !== t.spaceId).map((sp) => `<button class="ctx-item" data-move-sp="${sp.id}"><span class="space-dot" style="background:${esc(sp.colourHex)};width:10px;height:10px"></span><span>Move to ${esc(sp.name)}</span></button>`).join("") : ""}
      <div class="ctx-sep"></div>
      <button class="ctx-item" style="color:var(--danger)" data-ca="close">${icon("trash")}<span>Close Tab</span></button>
    `;
    const hideMenu = () => {
      cm.classList.add("hidden");
      if (state.contextMenuOpen) {
        state.contextMenuOpen = false;
        scheduleGeometrySync();
      }
    };
    cm.querySelectorAll("[data-move-sp]").forEach((b) => {
      b.onclick = () => {
        post({ type: "move_tab_to_space", tabId, spaceId: b.dataset.moveSp });
        hideMenu();
      };
    });
    cm.querySelectorAll("[data-ca]").forEach((b) =>
      b.onclick = () => {
        const a = b.dataset.ca;
        if (a === "pin") post({ type: "pin_tab", tabId });
        else if (a === "pinrow") post({ type: "toggle_pin_row", tabId });
        else if (a === "mute") post({ type: "mute_tab", tabId });
        else if (a === "sleep") post({ type: "sleep_tab", tabId });
        else if (a === "copy") {
          navigator.clipboard?.writeText(t.url).catch(() => {});
          post({ type: "select_tab", tabId });
          post({ type: "trigger_command", commandId: "tabs.copyAddress" });
        }
        else if (a === "dup") post({ type: "duplicate_tab", tabId });
        else if (a === "group") {
          hideMenu();
          openPromptModal({
            title: "Add Tab to New Group",
            submitLabel: "Create Group",
            fields: [{ id: "name", label: "Tab Group Name", value: "Road Trip", placeholder: "Design Review, Q2 Planning…" }],
            swatches: ["#6366F1", "#37B288", "#3B82F6", "#EC4899", "#F59E0B", "#EA580C"],
            defaultColor: "#6366F1",
            onSubmit: ({ name, colourHex }) => {
              if (name) post({ type: "create_group", name, tabIds: [tabId], colourHex: colourHex || "#6366F1" });
            },
          });
          return;
        }
        else if (a === "split") { post({ type: "select_tab", tabId }); post({ type: "create_split" }); }
        else if (a === "close") post({ type: "close_tab", tabId });
        else if (a === "rename") {
          hideMenu();
          openPromptModal({
            title: "Rename Tab",
            submitLabel: "Save",
            fields: [{ id: "name", label: "Tab Name", value: t.customName || t.title || "", placeholder: "Custom name…" }],
            onSubmit: ({ name }) => post({ type: "rename_tab", tabId, name }),
          });
          return;
        }
        hideMenu();
      }
    );
    scheduleGeometrySync();
  }

  // Geometry synchronization to host Win32 child WebView2 HWNDs
  let geoTimer = null;
  function scheduleGeometrySync(immediate = false) {
    if (IS_LAUNCHER) return;
    const runSync = () => {
      geoTimer = null;
      const s = state.s;
      if (!s) return;
      const dpr = window.devicePixelRatio || 1;
      const stage = document.getElementById("stage-slot");
      if (!stage) return;
      const r = stage.getBoundingClientRect();
      const topTrim = s.findBarOpen ? Math.round(48 * dpr) : 0;
      const botTrim = 0;
      const cardMode = s.settings.pageAsCard && (!s.isFullscreen || s.settings.keepCardInFullScreen);
      const borderInset = cardMode ? Math.round(1 * dpr) : 0;
      const stagePx = {
        x: Math.round(r.left * dpr) + borderInset,
        y: Math.round(r.top * dpr) + borderInset + topTrim,
        width: Math.max(24, Math.round(r.width * dpr) - borderInset * 2),
        height: Math.max(24, Math.round(r.height * dpr) - borderInset * 2 - topTrim - botTrim),
      };
      const panes = {};
      const activeTab = s.tabs.find((t) => t.id === s.activeTabId);
      const isLiveWeb = (t) => Boolean(t && t.url && t.internalPage === "none" && !t.url.startsWith("search://"));
      if (activeTab) {
        const split = activeTab.splitId ? s.splits.find((sp) => sp.id === activeTab.splitId) : null;
        if (split && split.tabIds.length > 1) {
          const sizes = split.sizes.length === split.tabIds.length ? split.sizes : split.tabIds.map(() => 1 / split.tabIds.length);
          const splitHdrPx = Math.round(36 * dpr);
          let curX = stagePx.x;
          split.tabIds.forEach((tid, i) => {
            const w = Math.round(sizes[i] * stagePx.width);
            const pt = s.tabs.find((t) => t.id === tid);
            if (isLiveWeb(pt)) {
              panes[tid] = {
                x: curX + (i > 0 ? 4 : 0),
                y: stagePx.y + splitHdrPx,
                width: Math.max(80, w - (i > 0 ? 4 : 0) - (i < split.tabIds.length - 1 ? 4 : 0)),
                height: Math.max(40, stagePx.height - splitHdrPx),
              };
            }
            curX += w;
          });
        } else if (isLiveWeb(activeTab)) {
          panes[activeTab.id] = stagePx;
        }
      }
      post({
        type: "set_layout_geometry",
        stage: stagePx,
        panes,
        modalOpen: Boolean(state.modal || state.contextMenuOpen),
        capturePreview: Boolean((state.modal || state.contextMenuOpen) && !s.livePreviewDataUrl),
      });
    };

    if (immediate) {
      if (geoTimer) cancelAnimationFrame(geoTimer);
      runSync();
    } else {
      if (geoTimer) return;
      geoTimer = requestAnimationFrame(runSync);
    }
  }

  function detectWindowResizeEdge(e) {
    if (IS_LAUNCHER || state.s?.isMaximized || state.s?.isFullscreen) return null;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const b = 6;
    const left = e.clientX <= b;
    const right = e.clientX >= w - b;
    const top = e.clientY <= b;
    const bottom = e.clientY >= h - b;
    if (top && left) return ["topLeft", "nwse-resize"];
    if (top && right) return ["topRight", "nesw-resize"];
    if (bottom && left) return ["bottomLeft", "nesw-resize"];
    if (bottom && right) return ["bottomRight", "nwse-resize"];
    if (left) return ["left", "ew-resize"];
    if (right) return ["right", "ew-resize"];
    if (top) return ["top", "ns-resize"];
    if (bottom) return ["bottom", "ns-resize"];
    return null;
  }

  document.addEventListener("mousemove", (e) => {
    const hit = detectWindowResizeEdge(e);
    document.documentElement.style.cursor = hit ? hit[1] : "";
  });

  // Global DOM Event Hooks (Drag window, Resize borders, Sidebar resize, Shortcuts, Edge reveal)
  document.addEventListener("mousedown", (e) => {
    if (!e.target.closest("#context-menu")) {
      document.getElementById("context-menu").classList.add("hidden");
      if (state.contextMenuOpen) {
        state.contextMenuOpen = false;
        scheduleGeometrySync();
      }
    }
    if (e.button === 0) {
      const hit = detectWindowResizeEdge(e);
      if (hit) {
        e.preventDefault();
        post({ type: "window_resize", edge: hit[0] });
        return;
      }
      if (e.target.closest(".drag-region") && !e.target.closest(".no-drag, button, input, .sidebar-resizer")) {
        post({ type: "window_cmd", action: "drag" });
      }
    }
  });

  document.addEventListener("dblclick", (e) => {
    if (e.button === 0 && e.target.closest(".drag-region") && !e.target.closest(".no-drag, button, input, .sidebar-resizer")) {
      post({ type: "window_cmd", action: "maximize" });
    }
  });

  document.getElementById("sidebar-resizer")?.addEventListener("mousedown", (ev) => {
    ev.preventDefault();
    const resEl = document.getElementById("sidebar-resizer");
    resEl?.classList.add("dragging");
    const startX = ev.clientX;
    const origW = state.s?.settings?.sidebarWidth || 232;
    const isRight = state.s?.settings?.tabsLayout === "right";
    const move = (m) => {
      const delta = isRight ? startX - m.clientX : m.clientX - startX;
      const w = Math.max(176, Math.min(440, Math.round(origW + delta)));
      document.documentElement.style.setProperty("--sidebar-w", `${w}px`);
      scheduleGeometrySync(true);
    };
    const up = (u) => {
      resEl?.classList.remove("dragging");
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      const delta = isRight ? startX - u.clientX : u.clientX - startX;
      const w = Math.max(176, Math.min(440, Math.round(origW + delta)));
      post({ type: "update_settings", patch: { sidebarWidth: w } });
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  });

  document.getElementById("side-panel-resizer")?.addEventListener("mousedown", (ev) => {
    ev.preventDefault();
    const resEl = document.getElementById("side-panel-resizer");
    resEl?.classList.add("dragging");
    const startX = ev.clientX;
    const origW = state.s?.settings?.sidePanelWidth || 340;
    const move = (m) => {
      const w = Math.max(260, Math.min(520, Math.round(origW + (startX - m.clientX))));
      document.documentElement.style.setProperty("--sidepanel-w", `${w}px`);
      scheduleGeometrySync(true);
    };
    const up = (u) => {
      resEl?.classList.remove("dragging");
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      const w = Math.max(260, Math.min(520, Math.round(origW + (startX - u.clientX))));
      post({ type: "update_settings", patch: { sidePanelWidth: w } });
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (state.modal === "decks" && state.deckPresenting) {
        state.deckPresenting = false;
        renderOverlay();
      } else if (state.modal && !IS_LAUNCHER) {
        closeAllModals();
      } else if (state.s?.findBarOpen) {
        post({ type: "close_find_bar" });
      }
    } else if (
      state.modal === "decks" &&
      !state.deckEditing &&
      (e.key === "ArrowLeft" || e.key === "ArrowRight") &&
      !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
    ) {
      e.preventDefault();
      document.getElementById(e.key === "ArrowLeft" ? "dk-prev" : "dk-next")?.click();
    } else if (
      !IS_LAUNCHER &&
      !state.modal &&
      (e.code === "Space" || e.key === " ") &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey
    ) {
      const ae = document.activeElement;
      const inField = ae && (ae.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/i.test(ae.tagName));
      const activeTab = state.s?.tabs?.find((t) => t.id === state.s.activeTabId);
      const isLive = Boolean(activeTab?.url && !activeTab.url.startsWith("search://") && (!activeTab.internalPage || activeTab.internalPage === "none"));
      if (!inField && isLive) {
        e.preventDefault();
        ae?.blur?.();
        post({ type: "space_play_pause" });
      }
    }
  });

  document.getElementById("edge-reveal-zone")?.addEventListener("mouseenter", () => {
    if (state.s?.sidebarFolded && !state.s?.sidebarRevealed) {
      post({ type: "set_sidebar_revealed", revealed: true });
    }
  });
  document.getElementById("sidebar")?.addEventListener("mouseleave", () => {
    if (state.s?.sidebarFolded && state.s?.sidebarRevealed) {
      post({ type: "set_sidebar_revealed", revealed: false });
    }
  });
  document.getElementById("sidebar")?.addEventListener("transitionend", () => {
    scheduleGeometrySync(true);
  });
  let lastSwipeAt = 0;
  document.getElementById("sidebar")?.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) > 36 && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.4) {
      const now = Date.now();
      if (now - lastSwipeAt > 420) {
        lastSwipeAt = now;
        post({ type: "swipe_space", direction: e.deltaX > 0 ? 1 : -1 });
      }
    }
  }, { passive: true });

  const syncStageAndSplits = () => {
    const s = state.s;
    if (s) {
      const activeTab = s.tabs.find((t) => t.id === s.activeTabId);
      if (activeTab?.splitId && (s.splits || []).some((sp) => sp.id === activeTab.splitId && sp.tabIds.length > 1)) {
        renderSplitChrome(s, activeTab);
      }
    }
    scheduleGeometrySync(true);
  };

  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(syncStageAndSplits).observe(document.body);
    const stageEl = document.getElementById("stage-slot");
    if (stageEl) {
      new ResizeObserver(syncStageAndSplits).observe(stageEl);
    }
  }
  window.addEventListener("resize", syncStageAndSplits);

  post({ type: "ui_ready" });
})();
