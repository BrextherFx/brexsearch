import { useCallback, useEffect, useRef, useState } from 'react';
import { Link2, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { postToHost } from '../../services/ipc';
import { useBrowserStore } from '../../stores/browserStore';
import { DIAL_TICKS, HOME_THEME_PRESETS, OFFICIAL_SWATCH_FALLBACK } from '../../utils/browser';

const SEVEN_SEG: Record<number, number[]> = {
  0: [1, 1, 1, 1, 1, 1, 0],
  1: [0, 1, 1, 0, 0, 0, 0],
  2: [1, 1, 0, 1, 1, 0, 1],
  3: [1, 1, 1, 1, 0, 0, 1],
  4: [0, 1, 1, 0, 0, 1, 1],
  5: [1, 0, 1, 1, 0, 1, 1],
  6: [1, 0, 1, 1, 1, 1, 1],
  7: [1, 1, 1, 0, 0, 0, 0],
  8: [1, 1, 1, 1, 1, 1, 1],
  9: [1, 1, 1, 1, 0, 1, 1],
};

function LcdDigit({ digit, x }: { digit: number; x: number }) {
  const segs = SEVEN_SEG[digit] || SEVEN_SEG[0];
  return (
    <g transform={`translate(${x} 0)`}>
      <rect className={`knob-lcd-segment ${segs[0] ? 'is-on' : ''}`} rx="0.5" x="0.9" y="0" width="4.2" height="1.6" />
      <rect className={`knob-lcd-segment ${segs[1] ? 'is-on' : ''}`} rx="0.5" x="4.4" y="0.9" width="1.6" height="4.2" />
      <rect className={`knob-lcd-segment ${segs[2] ? 'is-on' : ''}`} rx="0.5" x="4.4" y="6.9" width="1.6" height="4.2" />
      <rect className={`knob-lcd-segment ${segs[3] ? 'is-on' : ''}`} rx="0.5" x="0.9" y="10.4" width="4.2" height="1.6" />
      <rect className={`knob-lcd-segment ${segs[4] ? 'is-on' : ''}`} rx="0.5" x="0" y="6.9" width="1.6" height="4.2" />
      <rect className={`knob-lcd-segment ${segs[5] ? 'is-on' : ''}`} rx="0.5" x="0" y="0.9" width="1.6" height="4.2" />
      <rect className={`knob-lcd-segment ${segs[6] ? 'is-on' : ''}`} rx="0.5" x="0.9" y="5.2" width="4.2" height="1.6" />
    </g>
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [59, 130, 246];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const ch = (x: number, y: number) =>
    Math.round(x + (y - x) * t)
      .toString(16)
      .padStart(2, '0');
  return `#${ch(r1, r2)}${ch(g1, g2)}${ch(b1, b2)}`;
}

function applyInstantWashPreview(hex: string, level: number, glassClear: number, glassEnabled: boolean) {
  const dark = document.documentElement.dataset.look !== 'light';
  const baseBg = dark ? '#0d1118' : '#eef2f9';
  const tintFactor = 0.08 + (level / 11) * 0.44;
  const startHex = mixHex(baseBg, hex, Math.min(0.65, tintFactor * 1.15));
  const endHex = mixHex(baseBg, hex, tintFactor * 0.65);
  const baseOp = dark ? 0.56 + (level / 11) * 0.36 : 0.48 + (level / 11) * 0.34;
  const effOp = glassEnabled ? Math.max(0.24, baseOp * (1 - glassClear * 0.55)) : 1.0;

  const rs = document.documentElement.style;
  rs.setProperty('--wash-a', startHex);
  rs.setProperty('--wash-b', endHex);
  rs.setProperty('--wash-op', String(effOp));
}

export function SpacesDialModal() {
  const snapshot = useBrowserStore((s) => s.snapshot);
  const closeAllModals = useBrowserStore((s) => s.closeAllModals);
  const openModal = useBrowserStore((s) => s.openModal);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const flushTimerRef = useRef<number | null>(null);

  const activeSpace =
    snapshot?.spaces.find((sp) => sp.id === snapshot.activeSpaceId) || snapshot?.spaces[0];

  const [nameDraft, setNameDraft] = useState(activeSpace?.name || 'Personal');
  const [creating, setCreating] = useState(false);
  const [newSpaceName, setNewSpaceName] = useState('');
  const [draftHex, setDraftHex] = useState(activeSpace?.colourHex || '#3a88c4');
  const [draftLevel, setDraftLevel] = useState(
    Math.max(0, Math.min(11, activeSpace?.contrastLevel ?? 3)),
  );
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!activeSpace) return;
    setNameDraft(activeSpace.name);
    if (!draggingRef.current) {
      setDraftHex(activeSpace.colourHex);
      setDraftLevel(Math.max(0, Math.min(11, activeSpace.contrastLevel ?? 3)));
    }
  }, [activeSpace?.id, activeSpace?.name, activeSpace?.colourHex, activeSpace?.contrastLevel]);

  useEffect(() => {
    return () => {
      if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
    };
  }, []);

  const commitSpacePatch = useCallback(
    (spaceId: string, hex: string, level: number, immediate: boolean) => {
      if (flushTimerRef.current) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      const send = () =>
        postToHost({
          type: 'update_space',
          spaceId,
          colourHex: hex,
          contrastLevel: Math.max(0, Math.min(11, level)),
        });
      if (immediate) {
        send();
      } else {
        flushTimerRef.current = window.setTimeout(send, 95);
      }
    },
    [],
  );

  if (!snapshot || !activeSpace) return null;

  const swatches = snapshot.officialSwatches?.length
    ? snapshot.officialSwatches
    : OFFICIAL_SWATCH_FALLBACK;
  const activeSw = swatches.find((sw) => sw.hex.toLowerCase() === draftHex.toLowerCase());
  const secondaryHex = activeSw?.secondary || mixHex(draftHex, '#ffffff', 0.45);
  const turnDeg = -112.5 + draftLevel * 22.5;
  const tens = Math.floor(draftLevel / 10);
  const ones = draftLevel % 10;

  const applyColorPreview = (nextHex: string, nextLevel: number, immediateIpc: boolean) => {
    const clamped = Math.max(0, Math.min(11, nextLevel));
    setDraftHex(nextHex);
    setDraftLevel(clamped);
    applyInstantWashPreview(
      nextHex,
      clamped,
      Number(snapshot.settings.glassClear ?? 0.35),
      Boolean(snapshot.settings.glassEnabled),
    );
    commitSpacePatch(activeSpace.id, nextHex, clamped, immediateIpc);
  };

  const levelFromPointer = (cx: number, cy: number): number => {
    const el = knobRef.current;
    if (!el) return draftLevel;
    const r = el.getBoundingClientRect();
    const dx = cx - (r.left + r.width / 2);
    const dy = cy - (r.top + r.height / 2);
    let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (deg < -145) deg += 360;
    deg = Math.max(-112.5, Math.min(135, deg));
    return Math.round((deg + 112.5) / 22.5);
  };

  const handleKnobPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    setIsDragging(true);
    const nextLvl = levelFromPointer(e.clientX, e.clientY);
    if (nextLvl !== draftLevel) {
      applyColorPreview(draftHex, nextLvl, false);
    }
  };

  const handleKnobPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const nextLvl = levelFromPointer(e.clientX, e.clientY);
    if (nextLvl !== draftLevel) {
      applyColorPreview(draftHex, nextLvl, false);
    }
  };

  const handleKnobPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    const finalLvl = levelFromPointer(e.clientX, e.clientY);
    applyColorPreview(draftHex, finalLvl, true);
  };

  return (
    <div className="space-popover-layer" onClick={closeAllModals}>
      <div
        className="space-popover"
        data-win-cutout="true"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 8 Dual-Tone Official Theme Swatches + Live Custom Picker */}
        <div className="theme-swatches">
          {swatches.map((sw) => {
            const selected = draftHex.toLowerCase() === sw.hex.toLowerCase();
            return (
              <span
                key={sw.theme}
                className={`theme-swatch ${selected ? 'is-selected' : ''}`}
                title={sw.name}
                style={
                  {
                    '--swatch': sw.hex,
                    '--swatch-2': sw.secondary,
                  } as React.CSSProperties
                }
                onClick={() => applyColorPreview(sw.hex, draftLevel, true)}
              />
            );
          })}
          <span
            className={`theme-swatch theme-swatch-custom ${!activeSw ? 'is-selected' : ''}`}
            title="Pick Any Custom Color"
          >
            <input
              type="color"
              aria-label="Custom space color"
              value={draftHex}
              onInput={(e) =>
                applyColorPreview((e.target as HTMLInputElement).value, draftLevel, false)
              }
              onChange={(e) => applyColorPreview(e.target.value, draftLevel, true)}
            />
          </span>
        </div>

        {/* Smooth 60fps Rotary OKLab Contrast Knob + 7-Segment LCD */}
        <div
          className="knob-panel"
          style={
            {
              '--swatch': draftHex,
              '--swatch-2': secondaryHex,
            } as React.CSSProperties
          }
        >
          <div
            ref={knobRef}
            className={`knob ${isDragging ? 'is-dragging' : ''}`}
            style={{ '--turn': `${turnDeg}deg` } as React.CSSProperties}
            onPointerDown={handleKnobPointerDown}
            onPointerMove={handleKnobPointerMove}
            onPointerUp={handleKnobPointerUp}
            onPointerCancel={handleKnobPointerUp}
            onWheel={(e) => {
              e.preventDefault();
              applyColorPreview(draftHex, draftLevel + (e.deltaY < 0 ? 1 : -1), false);
            }}
            title="Drag smoothly, scroll wheel, or click ticks to tune color wash (00–11)"
          >
            <svg className="knob-ticks" viewBox="-66 -66 132 132">
              {DIAL_TICKS.map((t) =>
                t.isStar ? (
                  <polygon
                    key={t.pos}
                    className={`knob-tick--star ${draftLevel >= t.pos ? 'is-lit' : ''}`}
                    points="43.13,38.63 44.25,41.59 47.41,41.74 44.94,43.72 45.78,46.77 43.13,45.03 40.48,46.77 41.32,43.72 38.85,41.74 42.01,41.59"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      applyColorPreview(draftHex, t.pos, true);
                    }}
                  />
                ) : (
                  <line
                    key={t.pos}
                    className={`knob-tick ${draftLevel >= t.pos ? 'is-lit' : ''}`}
                    x1={t.x1}
                    y1={t.y1}
                    x2={t.x2}
                    y2={t.y2}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      applyColorPreview(draftHex, t.pos, true);
                    }}
                  />
                ),
              )}
            </svg>
            <div className="knob-body">
              <svg className="knob-grip" viewBox="-42 -42 84 84">
                <circle className="knob-ridges knob-ridges--light" r="38.5" />
                <circle className="knob-ridges" r="38.5" />
                <circle className="knob-indicator" cy="-24.5" r="4.5" />
              </svg>
            </div>
          </div>

          <svg className="knob-lcd" viewBox="0 0 35 20">
            <rect className="knob-lcd-screen" x="0.25" y="0.25" width="34.5" height="19.5" rx="5.75" />
            <g transform="translate(11.2 4) skewX(-6.8)">
              <LcdDigit digit={tens} x={0} />
              <LcdDigit digit={ones} x={8} />
            </g>
          </svg>
        </div>

        {/* Right-Side Color, Appearance & Space Controls Card */}
        <div className="sp-controls-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>Theme &amp; Space Color</span>
            <button className="icon-btn" style={{ width: 22, height: 22 }} onClick={closeAllModals}>
              <X size={13} />
            </button>
          </div>

          {/* Look Mode (System / Dark / Light) */}
          <div className="sp-look-seg">
            {(['system', 'dark', 'light'] as const).map((lk) => (
              <button
                key={lk}
                type="button"
                className={`sp-look-btn ${snapshot.settings.look === lk ? 'is-active' : ''}`}
                onClick={() => postToHost({ type: 'update_settings', patch: { look: lk } })}
              >
                {lk === 'system' ? 'Auto' : lk === 'dark' ? 'Dark' : 'Light'}
              </button>
            ))}
          </div>

          {/* Glass Clarity Quick Slider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--text-muted)' }}>
            <span style={{ whiteSpace: 'nowrap' }}>Glass Tint</span>
            <input
              type="range"
              min={0}
              max={0.75}
              step={0.05}
              style={{ flex: 1, accentColor: draftHex }}
              value={Number(snapshot.settings.glassClear ?? 0.35)}
              onChange={(e) =>
                postToHost({
                  type: 'update_settings',
                  patch: { glassEnabled: true, glassClear: Number(e.target.value) },
                })
              }
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {snapshot.spaces.map((sp) => (
              <button
                key={sp.id}
                className={`sp-tab-chip ${sp.id === activeSpace.id ? 'active' : ''}`}
                onClick={() => postToHost({ type: 'select_space', spaceId: sp.id })}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: sp.id === activeSpace.id ? draftHex : sp.colourHex,
                  }}
                />
                {sp.name}
              </button>
            ))}
            <button
              className="sp-tab-chip"
              onClick={() => setCreating((v) => !v)}
            >
              <Plus size={11} /> New
            </button>
          </div>

          {creating && (
            <form
              style={{ display: 'flex', gap: 6 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (newSpaceName.trim()) {
                  postToHost({ type: 'create_space', name: newSpaceName.trim() });
                  setNewSpaceName('');
                  setCreating(false);
                }
              }}
            >
              <input
                className="field-input"
                autoFocus
                placeholder="New profile/space name…"
                value={newSpaceName}
                onChange={(e) => setNewSpaceName(e.target.value)}
              />
              <button type="submit" className="btn btn-sm btn-primary">
                Add
              </button>
            </form>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <input
              className="field-input"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => {
                if (nameDraft.trim() && nameDraft.trim() !== activeSpace.name) {
                  postToHost({
                    type: 'update_space',
                    spaceId: activeSpace.id,
                    name: nameDraft.trim(),
                  });
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && nameDraft.trim()) {
                  postToHost({
                    type: 'update_space',
                    spaceId: activeSpace.id,
                    name: nameDraft.trim(),
                  });
                }
              }}
            />
            <select
              className="field-select"
              value={activeSpace.homeTheme || ''}
              onChange={(e) =>
                postToHost({
                  type: 'update_space',
                  spaceId: activeSpace.id,
                  homeTheme: e.target.value || null,
                })
              }
            >
              <option value="">Space Wash</option>
              {HOME_THEME_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
            <button
              className="btn btn-sm"
              onClick={() =>
                postToHost({
                  type: 'update_space',
                  spaceId: activeSpace.id,
                  sharesSignIns: !activeSpace.sharesSignIns,
                })
              }
            >
              {activeSpace.sharesSignIns ? 'Shared Logins' : 'Isolated Cookies'}
            </button>
            <button
              className="btn btn-sm"
              onClick={() => openModal('linkrules')}
            >
              <Link2 size={11} /> Rules
            </button>
            <button
              className="btn btn-sm"
              onClick={() => postToHost({ type: 'load_demo_workspace' })}
            >
              <Sparkles size={11} /> Demo Sidebar
            </button>
          </div>

          {snapshot.spaces.length > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <button
                className="btn btn-sm btn-danger"
                onClick={() => postToHost({ type: 'delete_space', spaceId: activeSpace.id })}
              >
                <Trash2 size={11} /> Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
