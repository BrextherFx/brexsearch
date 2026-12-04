import { useEffect, useState } from 'react';
import { CornerDownLeft, Search } from 'lucide-react';
import { AutotypeSuggestionList, getAutotypeHint } from '../../components/AutotypeSuggestions';
import { postToHost } from '../../services/ipc';
import { useBrowserStore } from '../../stores/browserStore';
import type { OmniboxResult } from '../../types/browser';

export function OmniboxModal() {
  const snapshot = useBrowserStore((s) => s.snapshot);
  const ctx = useBrowserStore((s) => s.omniboxContext);
  const results = useBrowserStore((s) => s.omniboxResults);
  const selectedIdx = useBrowserStore((s) => s.omniboxIndex);
  const setOmniboxIndex = useBrowserStore((s) => s.setOmniboxIndex);
  const queryOmnibox = useBrowserStore((s) => s.queryOmnibox);
  const closeAllModals = useBrowserStore((s) => s.closeAllModals);

  const [input, setInput] = useState(ctx.prefill || '');
  const [navigated, setNavigated] = useState(false);

  useEffect(() => {
    setInput(ctx.prefill || '');
    setNavigated(false);
  }, [ctx.prefill]);

  if (!snapshot) return null;

  const showTransparent = !snapshot.settings.fieldHidesPage;

  const engineLabels: Record<string, string> = {
    google: 'Google',
    duckDuckGo: 'DuckDuckGo',
    bing: 'Bing',
    brave: 'Brave',
    ecosia: 'Ecosia',
    kagi: 'Kagi',
    custom: 'Search',
  };
  const engName = engineLabels[snapshot.settings.searchEngine] || 'Google';
  const autotypeHint = input.trim().length > 0 ? getAutotypeHint(input, results) : null;

  const runChoice = (picked: OmniboxResult | undefined, shiftKey: boolean) => {
    closeAllModals();
    if (!picked) {
      if (input.trim()) {
        postToHost({
          type: 'navigate',
          input: input.trim(),
          newTab: Boolean(ctx.newTab),
          targetTabId: ctx.targetTabId || undefined,
          shift: shiftKey,
        });
      }
      return;
    }
    if (picked.kind === 'command' && picked.commandId) {
      postToHost({ type: 'trigger_command', commandId: picked.commandId });
      return;
    }
    if ((picked.kind === 'openTab' || picked.kind === 'pinnedTab') && picked.tabId && !ctx.targetTabId) {
      postToHost({ type: 'select_tab', tabId: picked.tabId, focusContent: true });
      return;
    }
    const targetInput =
      navigated || picked.kind === 'suggested' || picked.kind === 'siteSearch' || picked.kind === 'bookmark' || picked.kind === 'visited'
        ? picked.target
        : input.trim() || picked.target;
    if (!targetInput) return;

    postToHost({
      type: 'navigate',
      input: targetInput,
      newTab: Boolean(ctx.newTab),
      targetTabId: ctx.targetTabId || undefined,
      shift: shiftKey,
    });
  };

  return (
    <div
      className={`overlay-backdrop ${showTransparent ? 'transparent-bg' : ''}`}
      onClick={closeAllModals}
    >
      {!showTransparent && snapshot.livePreviewDataUrl && (
        <img className="overlay-preview-bg" src={snapshot.livePreviewDataUrl} alt="" />
      )}
      <div className="omnibox-card" data-win-cutout="true" onClick={(e) => e.stopPropagation()}>
        <div className="omnibox-input-row">
          <Search size={17} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          <div className="autotype-input-stack" style={{ flex: 1 }}>
            {autotypeHint && (
              <div className="autotype-ghost-mirror omni" aria-hidden="true">
                <span style={{ color: 'transparent' }}>{input}</span>
                <span className="autotype-ghost-suffix">{autotypeHint.suffix}</span>
                <span className="autotype-tab-pill">Tab</span>
              </div>
            )}
            <input
              className="omnibox-input"
              autoFocus
              placeholder={
                ctx.targetTabId
                  ? `Search for Split Pane (${engName}), enter URL, or >command…`
                  : ctx.newTab
                    ? `Open New Tab with ${engName}, URL, or >command…`
                    : `Search ${engName}, enter URL, or >command…`
              }
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setNavigated(false);
                queryOmnibox(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Tab' && autotypeHint) {
                  e.preventDefault();
                  setInput(autotypeHint.fullText);
                  queryOmnibox(autotypeHint.fullText);
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setNavigated(true);
                  setOmniboxIndex(Math.min(results.length - 1, selectedIdx + 1));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setNavigated(true);
                  setOmniboxIndex(Math.max(0, selectedIdx - 1));
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  runChoice(navigated ? results[selectedIdx] : results[0], e.shiftKey);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  closeAllModals();
                }
              }}
            />
          </div>
          <span className="omnibox-row-badge" style={{ marginRight: 2 }}>{engName}</span>
          <button
            className="btn btn-sm btn-primary"
            onClick={() => runChoice(navigated ? results[selectedIdx] : results[0], false)}
          >
            Go <CornerDownLeft size={12} />
          </button>
        </div>

        <div className="omnibox-results">
          <AutotypeSuggestionList
            results={results}
            selectedIdx={selectedIdx}
            onHover={(idx) => {
              setNavigated(true);
              setOmniboxIndex(idx);
            }}
            onSelect={(r) => runChoice(r, false)}
            maxItems={10}
          />
        </div>
      </div>
    </div>
  );
}
