import { useRef, useState } from 'react';
import { RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';

export interface BrexMemberIdCardProps {
  firstName: string;
  age: string;
  role: string;
  spaceName?: string;
  spaceHex?: string;
  memberIdNumber?: string;
  preview?: boolean;
  compact?: boolean;
  shieldEnabled?: boolean;
  aiEnabled?: boolean;
}

export function BrexMemberIdCard({
  firstName,
  age,
  role,
  spaceName = 'Personal',
  spaceHex = '#6366f1',
  memberIdNumber = '020037',
  preview = false,
  compact = false,
  shieldEnabled = true,
  aiEnabled = true,
}: BrexMemberIdCardProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState(false);
  const [variant, setVariant] = useState<'ice' | 'obsidian'>('ice');
  const [tilt, setTilt] = useState({
    rx: 0,
    ry: 0,
    gx: -110,
    ga: 0,
    fsx: 0.5,
    fsy: 0.5,
    uvx: 50,
    uvy: 50,
  });

  const cleanName = firstName.trim() || 'Explorer';
  const cleanAge = age.trim() ? `${age.trim()} yrs` : '—';
  const cleanRole = role.trim() || 'Browser Pioneer';
  const handle =
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 14) || 'explorer';
  const serial = `BS-2026-${(memberIdNumber || '020037').padStart(6, '0')}`;
  const initials = cleanName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'B';

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const nx = (px - 0.5) * 2;
    const ny = (py - 0.5) * 2;
    setTilt({
      rx: Number((-ny * 11).toFixed(2)),
      ry: Number((nx * 14).toFixed(2)),
      gx: Number((-110 + px * 220).toFixed(1)),
      ga: 0.9,
      fsx: Number(px.toFixed(3)),
      fsy: Number(py.toFixed(3)),
      uvx: Number((px * 100).toFixed(1)),
      uvy: Number((py * 100).toFixed(1)),
    });
  };

  const resetTilt = () => {
    setTilt({
      rx: 0,
      ry: 0,
      gx: -110,
      ga: 0,
      fsx: 0.5,
      fsy: 0.5,
      uvx: 50,
      uvy: 50,
    });
  };

  const cardStyle = {
    transform: `rotateX(${tilt.rx}deg) rotateY(${flipped ? 180 + tilt.ry : tilt.ry}deg)`,
    '--idc-glare-x': `${tilt.gx}%`,
    '--idc-glare-a': String(tilt.ga),
    '--foil-sx': String(tilt.fsx),
    '--foil-sy': String(tilt.fsy),
    '--uv-x': `${tilt.uvx}%`,
    '--uv-y': `${tilt.uvy}%`,
    '--space-accent': spaceHex,
  } as React.CSSProperties;

  return (
    <div className={`idc-stage ${compact ? 'is-compact' : ''}`}>
      <div
        ref={wrapRef}
        className={`idc-wrap idc-theme-${variant}`}
        onPointerMove={handleMove}
        onPointerLeave={resetTilt}
      >
        <div
          className={`idc-card ${flipped ? 'is-flipped' : ''}`}
          role="button"
          tabIndex={0}
          aria-pressed={flipped}
          aria-label={flipped ? 'BrexSearch ID Card back side. Click to flip.' : 'BrexSearch ID Card front side. Click to flip.'}
          style={cardStyle}
          onClick={() => setFlipped((f) => !f)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setFlipped((f) => !f);
            }
          }}
        >
          {/* FRONT FACE */}
          <div className="idc-face idc-face-front">
            <div className="idc-face-clip">
              <div className="idc-bg" />
              <div className="idc-microgrid" aria-hidden="true" />
              <div className="idc-uv-layer" aria-hidden="true" />

              {/* Left Visual Emblem + Holographic Foil */}
              <div className="idc-left-col">
                <div className="idc-avatar-badge">
                  <div className="idc-face-foil" aria-hidden="true">
                    <span className="idc-foil-spec" />
                  </div>
                  <svg className="idc-emblem-svg" viewBox="0 0 64 64" aria-hidden="true">
                    <circle cx="32" cy="23" r="10.5" fill="currentColor" opacity="0.92" />
                    <path
                      d="M14 52c1.5-10 8.8-15.5 18-15.5S48.5 42 50 52"
                      fill="currentColor"
                      opacity="0.88"
                    />
                  </svg>
                  <span className="idc-avatar-initial">{initials}</span>
                </div>

                <div className="idc-chip-row">
                  <span className="idc-holo-chip">
                    <Sparkles size={10} /> CEF 158
                  </span>
                </div>
              </div>

              {/* Right Text & Structured Metadata */}
              <div className="idc-front-text">
                <div className="idc-front-head">
                  <span className="idc-title">BREXSEARCH // ID</span>
                  <span className="idc-serial">{serial}</span>
                </div>

                <dl className="idc-fields">
                  <div className="idc-field idc-field-wide">
                    <dt>FIRST NAME</dt>
                    <dd>{cleanName}</dd>
                  </div>
                  <div className="idc-field">
                    <dt>AGE</dt>
                    <dd>{cleanAge}</dd>
                  </div>
                  <div className="idc-field">
                    <dt>SPACE</dt>
                    <dd style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <span
                        className="idc-space-dot"
                        style={{ background: spaceHex || '#6366f1' }}
                      />
                      {spaceName}
                    </dd>
                  </div>
                  <div className="idc-field idc-field-wide">
                    <dt>ROLE</dt>
                    <dd>{cleanRole}</dd>
                  </div>
                </dl>

                <div className="idc-front-foot">
                  <span>{preview ? 'LIVE PREVIEW · READY TO MINT' : 'VERIFIED MEMBER PASS'}</span>
                  <span className="idc-status-pill">
                    <ShieldCheck size={10} /> {preview ? 'DRAFT' : 'ACTIVE'}
                  </span>
                </div>
              </div>

              <div className="idc-glare-wrap" aria-hidden="true">
                <div className="idc-glare" />
              </div>
              <div className="idc-edge" aria-hidden="true" />
            </div>
          </div>

          {/* BACK FACE */}
          <div className="idc-face idc-face-back">
            <div className="idc-face-clip">
              <div className="idc-bg" />
              <div className="idc-microgrid" aria-hidden="true" />
              <div className="idc-uv-layer" aria-hidden="true" />

              <div className="idc-back-body">
                <div className="idc-back-top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="idc-pass">PASS</span>
                    <span className="idc-handle">@{handle}</span>
                  </div>
                  <span className="idc-number">#{memberIdNumber || '020037'}</span>
                </div>

                <div className="idc-back-strip" aria-hidden="true">
                  <div className="idc-mag-gloss" />
                </div>

                <div className="idc-back-middle">
                  <div className="idc-dot-matrix" aria-hidden="true">
                    {Array.from({ length: 18 }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`idc-matrix-cell ${(idx + cleanName.length) % 3 === 0 ? 'is-on' : ''}`}
                      />
                    ))}
                  </div>
                  <div className="idc-stamps-col">
                    <span className="idc-stamp">ROLE: {cleanRole.toUpperCase()}</span>
                    <span className="idc-stamp">
                      SHIELD: {shieldEnabled ? 'ACTIVE' : 'PAUSED'} · AI: {aiEnabled ? 'ON' : 'OFF'}
                    </span>
                  </div>
                </div>

                <div className="idc-back-foot">
                  <div className="idc-barcode" aria-hidden="true">
                    {[3, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 2, 1, 3].map((w, i) => (
                      <span key={i} style={{ width: w * 1.6 }} />
                    ))}
                  </div>
                  <span className="idc-back-brand">BREXSEARCH 2.0 · CHROMIUM</span>
                </div>
              </div>

              <div className="idc-glare-wrap" aria-hidden="true">
                <div className="idc-glare" />
              </div>
              <div className="idc-edge" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>

      <div className="idc-controls">
        <button
          type="button"
          className="btn btn-sm idc-flip-btn"
          onClick={() => setFlipped((f) => !f)}
        >
          <RefreshCw size={12} /> Flip ID
        </button>
        <div className="idc-finish-pills" role="group" aria-label="ID Card Finish">
          <button
            type="button"
            className={`idc-finish-pill ${variant === 'ice' ? 'is-active' : ''}`}
            onClick={() => setVariant('ice')}
          >
            Glacier Ice
          </button>
          <button
            type="button"
            className={`idc-finish-pill ${variant === 'obsidian' ? 'is-active' : ''}`}
            onClick={() => setVariant('obsidian')}
          >
            Obsidian UV
          </button>
        </div>
      </div>
    </div>
  );
}
