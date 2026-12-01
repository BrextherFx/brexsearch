(() => {
  if (window.__searchMeetPip) return;
  window.__searchMeetPip = true;
  const post = (obj) => { try { window.chrome?.webview?.postMessage(JSON.stringify(obj)); } catch {} };

  const isCallPage = () => {
    const h = location.hostname.toLowerCase();
    return h === 'meet.google.com' || h.endsWith('.zoom.us') || h.includes('teams.microsoft.com') || h.includes('teams.live.com');
  };

  if (!isCallPage()) return;

  const checkCall = () => {
    const activeVideo = Array.from(document.querySelectorAll('video')).some(v => v.readyState >= 2 && !v.paused && v.videoWidth > 0);
    const inMeetingDom = !!document.querySelector('[data-meeting-title], [aria-label*="Leave call" i], [aria-label*="Mute" i], [data-tid="call-composite"]');
    post({ type: 'meet_call_state', active: activeVideo && inMeetingDom, url: location.href, title: document.title });
  };

  setInterval(checkCall, 2500);
})();
