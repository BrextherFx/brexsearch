(() => {
  if (window.__searchDrafts) return;
  window.__searchDrafts = true;
  const post = (obj) => { try { window.chrome?.webview?.postMessage(JSON.stringify(obj)); } catch {} };

  let dirty = false;
  const markDirty = (el) => {
    if (!el) return;
    const isPassword = el.tagName === 'INPUT' && el.type?.toLowerCase() === 'password';
    if (isPassword) return;
    if (el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && /text|search|email|url/i.test(el.type || 'text'))) {
      const len = (el.value ?? el.textContent ?? '').trim().length;
      const next = len >= 12;
      if (next !== dirty) {
        dirty = next;
        post({ type: 'draft_state', dirty });
      }
    }
  };

  document.addEventListener('input', (e) => markDirty(e.target), { passive: true, capture: true });
  document.addEventListener('submit', () => {
    if (dirty) {
      dirty = false;
      post({ type: 'draft_state', dirty: false });
    }
  }, true);
})();
