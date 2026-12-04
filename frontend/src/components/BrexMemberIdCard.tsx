import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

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

const VERT_SRC = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// Inspired by DmitryKurash/holospot grating dispersion + brushed aluminum specular relief
const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uTilt;
uniform float uTime;
uniform float uDarkMode;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Smooth CIE spectral wavelength dispersion (lambda in [0..1] across 400..680nm)
vec3 spectral(float t) {
  float x = fract(t);
  vec3 c = clamp(vec3(
    abs(x * 6.0 - 3.0) - 1.0,
    2.0 - abs(x * 6.0 - 2.0),
    2.0 - abs(x * 6.0 - 4.0)
  ), 0.0, 1.0);
  return pow(c, vec3(0.85));
}

void main() {
  vec2 uv = vUv;
  vec2 p = uv - 0.5;
  p.x *= 0.66;

  // Gentle breathing offset so static preview gleams naturally
  vec2 tilt = uTilt + vec2(sin(uTime * 0.7) * 0.09, cos(uTime * 0.55) * 0.07);

  // Smooth hourglass radial diffraction field (silkier brushed-metal pinch, no hard zigzags)
  float radialSpread = sqrt(p.x * p.x + p.y * p.y * 0.22 + 0.015);
  float pinch = p.x / (abs(p.y) + 0.16);
  float angle = atan(p.y + 0.0001, p.x * 1.35 + 0.00002);
  float fineBrush = (hash12(vec2(floor(uv.y * 620.0), floor(uv.x * 22.0))) - 0.5) * 0.075
                  + (hash12(vec2(floor(uv.y * 260.0), floor(uv.x * 7.0))) - 0.5) * 0.045;
  float scratch1 = smoothstep(0.988, 1.0, hash12(vec2(floor((uv.x * 0.85 + uv.y * 1.4) * 210.0), floor(uv.y * 22.0))));
  float scratch2 = smoothstep(0.990, 1.0, hash12(vec2(floor((uv.x * 1.15 - uv.y * 0.75) * 180.0), floor(uv.x * 16.0))));

  // Directional lamp specular band driven by pointer tilt
  vec2 lightDir = normalize(vec2(0.42 + tilt.x * 1.25, -0.52 + tilt.y * 1.15));
  float sweep = exp(-pow(dot(p, lightDir) * 3.0 - tilt.x * 0.65, 2.0));
  float edgeGlow = pow(1.0 - smoothstep(0.0, 0.55, 0.52 - max(abs(uv.x - 0.5), abs(uv.y - 0.5))), 2.4);

  // Grating wavelength dispersion phase (silky brushed aluminum butterfly diffraction)
  float lambda = angle / 6.2831853 + pinch * 0.065 + dot(p, tilt * 1.05) + radialSpread * 0.12 + fineBrush * 0.4;
  vec3 foil = spectral(lambda) * 0.65 + spectral(lambda + 0.07) * 0.35;

  // Mask diffraction into central hourglass pinwheel + outer diagonal flare
  float hourglass = exp(-abs(p.x) / (abs(p.y) * 0.85 + 0.12));
  float coneMask = clamp(0.18 + 0.76 * hourglass + edgeGlow * 0.55 + sweep * 0.42, 0.0, 1.15);

  // Brushed pewter-chrome vs matte charcoal-obsidian metal base (preserves crisp white typography)
  vec3 chromeBase = vec3(0.46, 0.48, 0.51) + fineBrush + vec3(sweep * 0.16);
  vec3 darkBase = vec3(0.065, 0.072, 0.088) + fineBrush * 0.35 + vec3(sweep * 0.11);
  vec3 base = mix(chromeBase, darkBase, uDarkMode);

  float foilStrength = mix(0.56, 0.44, uDarkMode) * coneMask * (0.36 + 0.64 * sweep + length(tilt) * 0.35);
  vec3 col = mix(base, base * 0.45 + foil * mix(0.74, 0.92, uDarkMode), clamp(foilStrength, 0.0, 0.76));

  // Crisp subtle brushed micro-scratch specular glints
  col += vec3(0.92, 0.96, 1.0) * (sweep * mix(0.14, 0.12, uDarkMode) + (scratch1 + scratch2) * (0.14 + sweep * 0.42));
  col = clamp(col, 0.0, 0.92);
  outColor = vec4(col, 1.0);
}`;

function HoloFoilCanvas({
  tiltRef,
  dark,
}: {
  tiltRef: React.MutableRefObject<{ nx: number; ny: number }>;
  dark: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const darkRef = useRef(dark);
  darkRef.current = dark;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    const uTilt = gl.getUniformLocation(prog, 'uTilt');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uDark = gl.getUniformLocation(prog, 'uDarkMode');

    let raf = 0;
    let curX = 0;
    let curY = 0;
    const start = performance.now();
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const syncSize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(180, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(260, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = (now: number) => {
      syncSize();
      curX += (tiltRef.current.nx - curX) * 0.16;
      curY += (tiltRef.current.ny - curY) * 0.16;

      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(uTilt, curX, curY);
      gl.uniform1f(uTime, reduceMotion ? 0.4 : (now - start) / 1000);
      gl.uniform1f(uDark, darkRef.current ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (!reduceMotion) {
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [tiltRef]);

  return <canvas ref={canvasRef} className="idc-holo-webgl" aria-hidden="true" />;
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
  const tiltRef = useRef({ nx: 0, ny: 0 });
  const [flipped, setFlipped] = useState(false);
  const [variant, setVariant] = useState<'chrome' | 'obsidian'>('chrome');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: -100, ga: 0 });

  const cleanName = firstName.trim() || 'Explorer';
  const cleanAge = age.trim() ? `${age.trim()} yrs` : '—';
  const cleanRole = role.trim() || 'Designer';
  const handle =
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 14) || 'explorer';
  const serial = `BS-${(memberIdNumber || '020037').padStart(6, '0')}`;
  const initials =
    cleanName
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
    tiltRef.current = { nx, ny };
    setTilt({
      rx: Number((-ny * 13).toFixed(2)),
      ry: Number((nx * 15).toFixed(2)),
      gx: Number((-100 + px * 200).toFixed(1)),
      ga: 0.85,
    });
  };

  const resetTilt = () => {
    tiltRef.current = { nx: 0, ny: 0 };
    setTilt({ rx: 0, ry: 0, gx: -100, ga: 0 });
  };

  const cardStyle = {
    transform: `rotateX(${tilt.rx}deg) rotateY(${flipped ? 180 + tilt.ry : tilt.ry}deg)`,
    '--idc-glare-x': `${tilt.gx}%`,
    '--idc-glare-a': String(tilt.ga),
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
          aria-label={
            flipped
              ? 'BrexSearch ID Card back side. Click to flip.'
              : 'BrexSearch ID Card front side. Click to flip.'
          }
          style={cardStyle}
          onClick={() => setFlipped((f) => !f)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setFlipped((f) => !f);
            }
          }}
        >
          {/* FRONT FACE — Vertical Brushed HoloSpot Work ID */}
          <div className="idc-face idc-face-front">
            <div className="idc-face-clip">
              <HoloFoilCanvas tiltRef={tiltRef} dark={variant === 'obsidian'} />

              <div className="idc-v-top">
                <span>IDENTITY CARD</span>
                <span>{preview ? 'DRAFT · V1.0.38' : 'V1.0.38'}</span>
              </div>

              {/* Biomorphic Metaball Bridge + Circular Avatar Portrait */}
              <div className="idc-v-hero">
                <svg className="idc-metaball-svg" viewBox="0 0 260 72" aria-hidden="true">
                  <path
                    d="M16 36c0-10 14-18 28-14 14 4 20 8 36 0s28-16 50-16 34 12 50 16 22-4 36 0c14 4 28 4 28 14s-14 16-28 13-22-4-36 1-28 16-50 16-34-12-50-16-22 3-36-1S16 46 16 36Z"
                    fill="currentColor"
                  />
                </svg>
                <div className="idc-v-avatar">
                  <svg className="idc-emblem-svg" viewBox="0 0 64 64" aria-hidden="true">
                    <circle cx="32" cy="23" r="10.5" fill="currentColor" />
                    <path
                      d="M13 54c2-11 9.5-17 19-17s17 6 19 17"
                      fill="currentColor"
                    />
                  </svg>
                  <span className="idc-avatar-monogram">{initials}</span>
                </div>
              </div>

              {/* Centered Member Name */}
              <div className="idc-front-text">
                <h3 className="idc-v-name">{cleanName}</h3>

                {/* Etched Hairline Divider Table (Role | Age | Pass) */}
                <dl className="idc-v-table">
                  <div className="idc-v-row">
                    <dt>Role</dt>
                    <span className="idc-v-sep" aria-hidden="true" />
                    <dd>{cleanRole}</dd>
                  </div>
                  <div className="idc-v-row">
                    <dt>Age</dt>
                    <span className="idc-v-sep" aria-hidden="true" />
                    <dd>{cleanAge}</dd>
                  </div>
                  <div className="idc-v-row">
                    <dt>Space</dt>
                    <span className="idc-v-sep" aria-hidden="true" />
                    <dd style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: 5 }}>
                      <span
                        className="idc-space-dot"
                        style={{ background: spaceHex || '#6366f1' }}
                      />
                      {spaceName}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Bottom Lattice Metaball Wave + Etched Stamp */}
              <div className="idc-v-lattice">
                <svg className="idc-metaball-svg" viewBox="0 0 260 58" aria-hidden="true">
                  <path
                    d="M12 22c14-11 32-10 46 2s26 4 40-5 32-8 46 4 28 3 44-5 34-6 46 6 8 24-6 26-26-7-42 1-30 9-44-2-28-4-42 5-32 7-46-4-32-3-42-26Z"
                    fill="currentColor"
                  />
                </svg>
              </div>

              <div className="idc-v-bottom">
                <div>
                  <div>BREXSEARCH</div>
                  <div className="idc-v-sub">CHROMIUM 158</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div>{preview ? 'DRAFT PASS' : 'SYNCED'}</div>
                  <div className="idc-v-sub">{serial}</div>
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
              <HoloFoilCanvas tiltRef={tiltRef} dark={variant === 'obsidian'} />

              <div className="idc-v-top">
                <span className="idc-pass">PASS</span>
                <span className="idc-number">#{memberIdNumber || '020037'}</span>
              </div>

              <div className="idc-v-handle-block">
                <span className="idc-handle">@{handle}</span>
                <div className="idc-back-strip" aria-hidden="true">
                  <div className="idc-mag-gloss" />
                </div>
              </div>

              <div className="idc-v-back-grid">
                <div className="idc-dot-matrix" aria-hidden="true">
                  {Array.from({ length: 24 }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`idc-matrix-cell ${(idx + cleanName.length) % 3 === 0 ? 'is-on' : ''}`}
                    />
                  ))}
                </div>
                <div className="idc-stamps-col">
                  <span className="idc-stamp">ROLE: {cleanRole.toUpperCase()}</span>
                  <span className="idc-stamp">SHIELD: {shieldEnabled ? 'ACTIVE' : 'PAUSED'}</span>
                  <span className="idc-stamp">AI: {aiEnabled ? 'ENABLED' : 'OFF'}</span>
                </div>
              </div>

              <div className="idc-v-back-foot">
                <div className="idc-barcode" aria-hidden="true">
                  {[3, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 2, 1, 3, 2, 1].map((w, i) => (
                    <span key={i} style={{ width: w * 1.6 }} />
                  ))}
                </div>
                <span className="idc-v-sub">BREXSEARCH v1.0.38 · VERIFIED</span>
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
            className={`idc-finish-pill ${variant === 'chrome' ? 'is-active' : ''}`}
            onClick={() => setVariant('chrome')}
          >
            Holo Chrome
          </button>
          <button
            type="button"
            className={`idc-finish-pill ${variant === 'obsidian' ? 'is-active' : ''}`}
            onClick={() => setVariant('obsidian')}
          >
            Holo Dark
          </button>
        </div>
      </div>
    </div>
  );
}
