(() => {
  if (window.__searchLinkHover) return;
  window.__searchLinkHover = {
    peekMode: 'Shift',
    altSplit: true,
    backspaceBack: false,
    hoverBubble: true
  };
  const post = (obj) => { try { window.brexPage?.postMessage(JSON.stringify(obj)); } catch {} };
  const isNavigable = (href) => /^https?:\/\//i.test(href || '');
  let lastHref = '';
  let pill = null;

  const isTopFrame = (() => {
    try { return window.self === window.top; } catch { return false; }
  })();

  const ensurePill = () => {
    if (!isTopFrame) return null;
    if (pill && document.documentElement.contains(pill)) return pill;
    pill = document.createElement('div');
    pill.id = '__brex_hover_pill';
    Object.assign(pill.style, {
      position: 'fixed',
      left: '10px',
      bottom: '10px',
      maxWidth: 'min(480px, 76vw)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      padding: '4px 10px',
      borderRadius: '8px',
      font: '500 11.5px/1.35 system-ui, -apple-system, Segoe UI, sans-serif',
      background: 'rgba(15, 20, 32, 0.88)',
      color: '#e2e8f0',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
      backdropFilter: 'blur(12px)',
      pointerEvents: 'none',
      zIndex: '2147483647',
      opacity: '0',
      transition: 'opacity 85ms ease'
    });
    (document.body || document.documentElement).appendChild(pill);
    return pill;
  };

  const renderPill = (href) => {
    if (!isTopFrame) return;
    if (!href || !window.__searchLinkHover.hoverBubble) {
      if (pill) pill.style.opacity = '0';
      return;
    }
    const el = ensurePill();
    if (!el) return;
    el.textContent = href;
    el.style.opacity = '1';
  };

  document.addEventListener('mouseover', (e) => {
    if (!window.__searchLinkHover.hoverBubble) {
      renderPill('');
      return;
    }
    const a = e.target?.closest?.('a[href]');
    const href = a && a.href && !a.href.startsWith('javascript:') ? a.href : '';
    if (href !== lastHref) {
      lastHref = href;
      renderPill(href);
      post({ type: 'hover_link', href });
    }
  }, { passive: true, capture: true });

  document.addEventListener('mouseleave', () => {
    if (lastHref) {
      lastHref = '';
      renderPill('');
      post({ type: 'hover_link', href: '' });
    }
  }, { passive: true });

  document.addEventListener('click', (e) => {
    if (e.button !== 0) return;
    const a = e.target?.closest?.('a[href]');
    if (!a || !isNavigable(a.href)) return;

    const cfg = window.__searchLinkHover;
    const matchPeek =
      (cfg.peekMode === 'Shift' && e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) ||
      (cfg.peekMode === 'AltShift' && e.shiftKey && e.altKey && !e.ctrlKey) ||
      (cfg.peekMode === 'CtrlAlt' && e.ctrlKey && e.altKey && !e.shiftKey);

    if (matchPeek) {
      e.preventDefault();
      e.stopPropagation();
      post({ type: 'peek_link', href: a.href, title: a.textContent?.trim() || a.href });
      return;
    }

    if (cfg.altSplit && e.altKey && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault();
      e.stopPropagation();
      post({ type: 'split_link', href: a.href });
    }
  }, true);

  document.addEventListener('keydown', (e) => {
    if (!window.__searchLinkHover.backspaceBack) return;
    if (e.key !== 'Backspace' || e.ctrlKey || e.altKey || e.metaKey) return;
    const el = document.activeElement;
    const editing = el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/i.test(el.tagName));
    if (!editing) {
      e.preventDefault();
      post({ type: 'nav_back' });
    }
  });
})();
