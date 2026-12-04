import { CornerDownLeft, Globe, Search, Sparkles, Terminal } from 'lucide-react';
import { Favicon } from './Favicon';
import { isLiveWebUrl } from '../utils/browser';
import type { OmniboxResult } from '../types/browser';

const KIND_LABELS: Record<string, string> = {
  openTab: 'Switch to Tab',
  pinnedTab: 'Pinned Tab',
  bookmark: 'Bookmark',
  visited: 'Site',
  search: 'Search',
  siteSearch: 'Site Search',
  suggested: 'Autotype',
  command: 'Command',
};

/**
 * Computes an inline prefix completion ("autotype" suffix) for the top matching suggestion.
 */
export function getAutotypeHint(query: string, results: OmniboxResult[]): {
  fullText: string;
  suffix: string;
} | null {
  const raw = query;
  const q = raw.trimStart();
  if (q.length < 2 || q.startsWith('>')) return null;
  const qLow = q.toLowerCase();

  for (const r of results) {
    if (r.kind === 'command' || r.kind === 'search') continue;
    const candidates = [r.title];
    if (isLiveWebUrl(r.target)) {
      try {
        const host = new URL(r.target).hostname.replace(/^www\./, '');
        candidates.push(host);
      } catch {
        // ignore invalid URL
      }
    }
    for (const cand of candidates) {
      const clean = cand.trim();
      if (clean.toLowerCase().startsWith(qLow) && clean.length > q.length) {
        return {
          fullText: clean,
          suffix: clean.slice(q.length),
        };
      }
    }
  }
  return null;
}

export function AutotypeSuggestionList({
  results,
  selectedIdx,
  onHover,
  onSelect,
  maxItems = 7,
  lightSurface = false,
}: {
  results: OmniboxResult[];
  selectedIdx: number;
  onHover: (idx: number) => void;
  onSelect: (item: OmniboxResult) => void;
  maxItems?: number;
  lightSurface?: boolean;
}) {
  if (!results.length) return null;

  return (
    <div className={`autotype-list ${lightSurface ? 'is-light' : ''}`}>
      {results.slice(0, maxItems).map((r, idx) => {
        const isUrl = isLiveWebUrl(r.target) && r.kind !== 'search' && r.kind !== 'suggested';
        return (
          <button
            key={`${r.kind}-${r.target}-${idx}`}
            type="button"
            className={`autotype-row ${idx === selectedIdx ? 'is-selected' : ''}`}
            onMouseEnter={() => onHover(idx)}
            onMouseDown={(e) => {
              e.preventDefault();
              onSelect(r);
            }}
          >
            <span className="autotype-row-icon">
              {r.kind === 'command' ? (
                <Terminal size={13} />
              ) : isUrl ? (
                <Favicon url={r.target} fallbackTitle={r.title} size={14} />
              ) : r.kind === 'suggested' ? (
                <Sparkles size={13} />
              ) : r.kind === 'visited' ? (
                <Globe size={13} />
              ) : (
                <Search size={13} />
              )}
            </span>
            <span className="autotype-row-main">
              <span className="autotype-row-title">{r.title}</span>
              {r.subtitle && r.subtitle !== r.title && (
                <span className="autotype-row-sub">{r.subtitle}</span>
              )}
            </span>
            <span className="autotype-row-badge">
              {idx === selectedIdx && <CornerDownLeft size={10} />}
              {KIND_LABELS[r.kind] || r.kind}
            </span>
          </button>
        );
      })}
    </div>
  );
}
