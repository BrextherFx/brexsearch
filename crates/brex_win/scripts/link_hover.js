(() => {
  if (window.__searchLinkHover) return;
  window.__searchLinkHover = {
    peekMode: 'Shift',
    altSplit: true,
    backspaceBack: false,
    hoverBubble: true
  };
  const post = (obj) => { try { window.chrome?.webview?.postMessage(JSON.stringify(obj)); } catch {} };
  let lastHref = '';

  document.addEventListener('mouseover', (e) => {
    if (!window.__searchLinkHover.hoverBubble) return;
    const a = e.target?.closest?.('a[href]');
    const href = a ? a.href : '';
    if (href !== lastHref) {
      lastHref = href;
      post({ type: 'hover_link', href });
    }
  }, { passive: true, capture: true });

  document.addEventListener('mouseleave', () => {
    if (lastHref) {
      lastHref = '';
      post({ type: 'hover_link', href: '' });
    }
  }, { passive: true });

  document.addEventListener('click', (e) => {
    if (e.button !== 0) return;
    const a = e.target?.closest?.('a[href]');
    if (!a || !a.href || a.href.startsWith('javascript:')) return;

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
