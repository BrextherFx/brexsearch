import { useState } from 'react';
import { faviconUrl, hostOf } from '../utils/browser';

interface FaviconProps {
  url?: string | null;
  fallbackTitle?: string;
  size?: number;
}

export function Favicon({ url, fallbackTitle = '', size = 15 }: FaviconProps) {
  const localFav = faviconUrl(url);
  const cleanHost = (hostOf(url) || fallbackTitle || 'B').replace(/^www\./, '');
  const letter = (cleanHost[0] || 'B').toUpperCase();
  const s2Url = hostOf(url)
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(cleanHost)}&sz=64`
    : '';
  const [stage, setStage] = useState<'local' | 's2' | 'badge'>(localFav ? 'local' : 'badge');

  const src = stage === 'local' ? localFav : stage === 's2' ? s2Url : null;
  if (!src || stage === 'badge') {
    return (
      <span
        style={{
          width: size,
          height: size,
          borderRadius: 4,
          background: 'var(--accent-bg)',
          color: 'var(--accent)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: Math.max(9, size - 5),
          fontWeight: 700,
          flexShrink: 0,
        }}
      >
        {letter}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt=""
      style={{
        width: size,
        height: size,
        borderRadius: 4,
        objectFit: 'contain',
        flexShrink: 0,
      }}
      onError={() => {
        if (stage === 'local' && s2Url) setStage('s2');
        else setStage('badge');
      }}
    />
  );
}
