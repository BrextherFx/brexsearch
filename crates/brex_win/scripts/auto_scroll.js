(() => {
  if (window.__searchAutoScroll) return;
  window.__searchAutoScroll = { middleClickEnabled: true, smoothWheel: true };

  let active = false;
  let originX = 0, originY = 0, curX = 0, curY = 0;
  let indicator = null;
  let rafId = 0;

  const stop = () => {
    active = false;
    cancelAnimationFrame(rafId);
    if (indicator) { indicator.remove(); indicator = null; }
  };

  const step = () => {
    if (!active) return;
    const dx = curX - originX;
    const dy = curY - originY;
    const dead = 12;
    const sx = Math.abs(dx) > dead ? Math.sign(dx) * Math.pow((Math.abs(dx) - dead) / 8, 1.35) : 0;
    const sy = Math.abs(dy) > dead ? Math.sign(dy) * Math.pow((Math.abs(dy) - dead) / 8, 1.35) : 0;
    if (sx !== 0 || sy !== 0) window.scrollBy(sx, sy);
    rafId = requestAnimationFrame(step);
  };

  document.addEventListener('mousedown', (e) => {
    if (active) { stop(); e.preventDefault(); return; }
    if (!window.__searchAutoScroll.middleClickEnabled || e.button !== 1) return;
    if (e.target?.closest?.('a[href]')) return;
    e.preventDefault();
    active = true;
    originX = curX = e.clientX;
    originY = curY = e.clientY;
    indicator = document.createElement('div');
    indicator.style.cssText = `position:fixed;left:${originX - 14}px;top:${originY - 14}px;width:28px;height:28px;border-radius:999px;background:rgba(15,23,42,.75);border:2px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,.4);z-index:2147483646;pointer-events:none;`;
    document.documentElement.appendChild(indicator);
    rafId = requestAnimationFrame(step);
  }, true);

  document.addEventListener('mousemove', (e) => {
    if (!active) return;
    curX = e.clientX;
    curY = e.clientY;
  }, { passive: true });

  document.addEventListener('keydown', (e) => {
    if (active && e.key === 'Escape') stop();
  });
})();
