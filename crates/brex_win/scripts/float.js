(() => {
  window.__search = window.__search || {};
  const post = (obj) => { try { window.chrome?.webview?.postMessage(JSON.stringify(obj)); } catch {} };

  const primaryMedia = () => {
    const list = [...document.querySelectorAll('video'), ...document.querySelectorAll('audio')];
    return list.find(m => !m.paused) || list[0] || null;
  };

  window.__search.togglePlay = () => {
    const m = primaryMedia();
    if (!m) return;
    if (m.paused) m.play().catch(() => {}); else m.pause();
  };

  window.__search.seekBy = (deltaSec) => {
    const m = primaryMedia();
    if (m) m.currentTime = Math.max(0, Math.min(m.duration || 1e9, m.currentTime + deltaSec));
  };

  window.__search.openPictureInPicture = async () => {
    const v = document.querySelector('video');
    if (v && document.pictureInPictureEnabled && !v.disablePictureInPicture) {
      try {
        if (document.pictureInPictureElement) await document.exitPictureInPicture();
        else await v.requestPictureInPicture();
        return true;
      } catch { return false; }
    }
    return false;
  };

  window.__search.captureVideoInfo = () => {
    const v = document.querySelector('video');
    if (!v) return null;
    return {
      src: v.currentSrc || v.src || '',
      title: document.title,
      paused: v.paused,
      muted: v.muted,
      currentTime: v.currentTime || 0,
      duration: Number.isFinite(v.duration) ? v.duration : 0
    };
  };

  let lastState = '';
  setInterval(() => {
    const m = primaryMedia();
    const state = m ? JSON.stringify({
      type: 'media_state',
      hasMedia: true,
      isVideo: m.tagName === 'VIDEO',
      playing: !m.paused,
      muted: m.muted,
      title: document.title,
      time: Math.floor(m.currentTime || 0),
      duration: Math.floor(Number.isFinite(m.duration) ? m.duration : 0)
    }) : JSON.stringify({ type: 'media_state', hasMedia: false });

    if (state !== lastState) {
      lastState = state;
      try { window.chrome?.webview?.postMessage(state); } catch {}
    }
  }, 1000);
})();
