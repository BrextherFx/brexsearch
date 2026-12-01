(() => {
  if (window.__searchVideoKeys) return;
  window.__searchVideoKeys = {
    enabled: true,
    waitForClick: false,
    doubleEscFullscreen: false
  };

  let lastEscTs = 0;

  const findPrimaryVideo = () => {
    const videos = Array.from(document.querySelectorAll('video')).filter(v => v.offsetWidth > 60 && v.offsetHeight > 40);
    if (!videos.length) return null;
    videos.sort((a, b) => (b.offsetWidth * b.offsetHeight) - (a.offsetWidth * a.offsetHeight));
    return videos[0];
  };

  const applyClickGate = () => {
    if (!window.__searchVideoKeys.waitForClick) return;
    document.querySelectorAll('video').forEach(v => {
      if (v.__searchClickedOk) return;
      if (!v.paused) v.pause();
      if (!v.__searchGateBound) {
        v.__searchGateBound = true;
        v.addEventListener('pointerdown', () => { v.__searchClickedOk = true; }, { once: true, capture: true });
        v.addEventListener('play', () => {
          if (window.__searchVideoKeys.waitForClick && !v.__searchClickedOk) v.pause();
        });
      }
    });
  };

  document.addEventListener('keydown', (e) => {
    const cfg = window.__searchVideoKeys;
    const el = document.activeElement;
    const editing = el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/i.test(el.tagName));

    if (e.key === 'Escape' && document.fullscreenElement && cfg.doubleEscFullscreen) {
      const now = Date.now();
      if (now - lastEscTs > 600) {
        lastEscTs = now;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
    }

    if (!cfg.enabled || editing || e.ctrlKey || e.altKey || e.metaKey) return;
    const v = findPrimaryVideo();
    if (!v) return;

    if (e.code === 'Space' && !e.target?.closest?.('button,a,input,summary')) {
      e.preventDefault();
      if (v.paused) { v.__searchClickedOk = true; v.play().catch(() => {}); }
      else v.pause();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      v.currentTime = Math.max(0, v.currentTime - 5);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      v.currentTime = Math.min(v.duration || 1e9, v.currentTime + 5);
    } else if ((e.key === 'm' || e.key === 'M') && !e.target?.closest?.('button,a,input')) {
      v.muted = !v.muted;
    } else if ((e.key === 'f' || e.key === 'F') && !e.target?.closest?.('button,a,input')) {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else v.requestFullscreen?.().catch(() => {});
    }
  }, true);

  setInterval(applyClickGate, 900);
})();
