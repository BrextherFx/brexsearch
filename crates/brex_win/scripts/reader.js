(() => {
  window.__search = window.__search || {};
  const post = (obj) => { try { window.chrome?.webview?.postMessage(JSON.stringify(obj)); } catch {} };

  let lastBucket = -1;
  const reportProgress = () => {
    const doc = document.documentElement;
    const max = Math.max(1, (doc.scrollHeight || 1) - window.innerHeight);
    const ratio = Math.max(0, Math.min(1, window.scrollY / max));
    const bucket = Math.round(ratio * 20);
    if (bucket !== lastBucket) {
      lastBucket = bucket;
      post({ type: 'read_progress', progress: ratio });
    }
  };
  window.addEventListener('scroll', reportProgress, { passive: true });

  window.__search.restoreScroll = (x, y) => {
    try { window.scrollTo(x || 0, y || 0); } catch {}
  };

  window.__search.getScrollState = () => ({ x: window.scrollX || 0, y: window.scrollY || 0 });

  window.__search.extractArticle = () => {
    const candidate =
      document.querySelector('article') ||
      document.querySelector('main') ||
      document.querySelector('[role="main"]') ||
      document.body;

    const clone = candidate.cloneNode(true);
    clone.querySelectorAll('script, style, nav, aside, header, footer, iframe, .ad, [aria-hidden="true"]')
      .forEach(n => n.remove());

    const heading = document.querySelector('h1')?.innerText?.trim() || document.title;
    const author = document.querySelector('meta[name="author"]')?.getAttribute('content') || '';
    const words = (clone.innerText || '').trim().split(/\s+/).filter(Boolean).length;
    const readMinutes = Math.max(1, Math.round(words / 220));
    return {
      title: heading,
      author,
      url: location.href,
      readMinutes,
      html: clone.innerHTML
    };
  };
})();
