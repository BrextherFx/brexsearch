import { useEffect, useRef } from 'react';
import { postToHost } from '../services/ipc';
import { useBrowserStore } from '../stores/browserStore';
import { isLiveWebUrl } from '../utils/browser';
import type { BrowserStateSnapshot, ModalKind } from '../types/browser';

interface CutoutRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Measures the native CEF browser stage rect, split-pane viewports, and floating shell cutouts
 * whenever UI chrome, sidebar fold, right side-panel, find bar, or floating overlays change.
 */
export function useLayoutGeometrySync(
  snapshot: BrowserStateSnapshot | null,
  modal: ModalKind,
  stageRef: React.RefObject<HTMLDivElement | null>,
) {
  const contextMenu = useBrowserStore((s) => s.contextMenu);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const pushGeometry = () => {
      const stageEl = stageRef.current;
      if (!stageEl) return;

      const sr = stageEl.getBoundingClientRect();
      const scale = window.devicePixelRatio || 1;
      const paneEls = stageEl.querySelectorAll<HTMLElement>('[data-split-pane]');
      const panes: Record<string, CutoutRect> = {};

      paneEls.forEach((p) => {
        const tid = p.dataset.splitPane;
        if (!tid) return;
        const r = p.getBoundingClientRect();
        panes[tid] = {
          x: Math.round(r.left * scale),
          y: Math.round(r.top * scale),
          width: Math.max(0, Math.round(r.width * scale)),
          height: Math.max(0, Math.round(r.height * scale)),
        };
      });

      const cutouts: CutoutRect[] = [];
      document.querySelectorAll<HTMLElement>('[data-win-cutout]').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width > 1 && r.height > 1) {
          cutouts.push({
            x: Math.round(r.left * scale),
            y: Math.round(r.top * scale),
            width: Math.max(0, Math.round(r.width * scale)),
            height: Math.max(0, Math.round(r.height * scale)),
          });
        }
      });

      const activeTab = snapshot?.tabs?.find((t) => t.id === snapshot.activeTabId);
      const isLiveWeb = Boolean(
        activeTab &&
          !activeTab.isSleeping &&
          !activeTab.loadError &&
          isLiveWebUrl(activeTab.url),
      );
      const modalKeepsPageVisible =
        isLiveWeb &&
        ((modal === 'omnibox' && !snapshot?.settings?.fieldHidesPage) ||
          modal === 'spaces' ||
          modal === 'mainmenu');
      const hidesTabs = modal !== null && !modalKeepsPageVisible;

      postToHost({
        type: 'set_layout_geometry',
        stage: {
          x: Math.round(sr.left * scale),
          y: Math.round(sr.top * scale),
          width: Math.max(0, Math.round(sr.width * scale)),
          height: Math.max(0, Math.round(sr.height * scale)),
        },
        panes,
        cutouts,
        modalOpen: hidesTabs,
      });
    };

    const schedule = () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(pushGeometry);
    };

    schedule();
    const ro = new ResizeObserver(schedule);
    if (stageRef.current) ro.observe(stageRef.current);
    document.querySelectorAll<HTMLElement>('[data-win-cutout]').forEach((el) => ro.observe(el));

    const mo = new MutationObserver(() => {
      document.querySelectorAll<HTMLElement>('[data-win-cutout]').forEach((el) => ro.observe(el));
      schedule();
    });
    mo.observe(document.body, { childList: true, subtree: true });

    window.addEventListener('resize', schedule);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [snapshot, modal, contextMenu, stageRef]);
}
