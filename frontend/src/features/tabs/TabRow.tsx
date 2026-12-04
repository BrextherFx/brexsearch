import { useState } from 'react';
import { Moon, Volume2, VolumeX, X } from 'lucide-react';
import { Favicon } from '../../components/Favicon';
import { postToHost } from '../../services/ipc';
import { useBrowserStore } from '../../stores/browserStore';
import { tabDisplayTitle } from '../../utils/browser';
import type { TabItem } from '../../types/browser';

interface TabRowProps {
  tab: TabItem;
  isActive: boolean;
  roomy?: boolean;
  showProgress?: boolean;
  shortcutNumber?: number | null;
  doubleClickRename?: boolean;
}

function liveWorkBadge(url: string | null | undefined): string {
  if (!url || url.startsWith('search://')) return '';
  const low = url.toLowerCase();
  if (low.includes('github.com') && low.includes('/pull')) return 'PR';
  if (low.includes('github.com') && low.includes('/issues')) return 'Issue';
  if (low.includes('notion.so') || low.includes('notion.site')) return 'Notion';
  if (low.includes('figma.com')) return 'Figma';
  if (low.includes('docs.google.com')) return 'Doc';
  if (low.includes('linear.app')) return 'Linear';
  return '';
}

export function TabRow({
  tab,
  isActive,
  roomy,
  showProgress,
  shortcutNumber,
  doubleClickRename,
}: TabRowProps) {
  const setContextMenu = useBrowserStore((s) => s.setContextMenu);
  const setDragTabId = useBrowserStore((s) => s.setDragTabId);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(tabDisplayTitle(tab));

  const title = tabDisplayTitle(tab);
  const workTag = liveWorkBadge(tab.url);

  const commitRename = () => {
    setEditing(false);
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== title) {
      postToHost({ type: 'rename_tab', tabId: tab.id, name: trimmed });
    }
  };

  return (
    <div
      className={[
        'tab-row',
        isActive ? 'is-active' : '',
        roomy ? 'roomy' : '',
        tab.isSleeping ? 'is-sleeping' : '',
        tab.isPrivate ? 'is-private' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      draggable
      onDragStart={() => setDragTabId(tab.id)}
      onDragEnd={() => setDragTabId(null)}
      onClick={(e) => {
        (e.currentTarget as HTMLElement).blur?.();
        postToHost({ type: 'select_tab', tabId: tab.id, focusContent: true });
      }}
      onDoubleClick={(e) => {
        if (doubleClickRename) {
          e.stopPropagation();
          setDraftName(title);
          setEditing(true);
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setContextMenu({ tabId: tab.id, x: e.clientX, y: e.clientY });
      }}
      title={tab.url || title}
    >
      {showProgress && isActive && tab.readProgress > 0.02 && (
        <div
          className="tab-read-progress"
          style={{ width: `${Math.min(100, Math.round(tab.readProgress * 100))}%` }}
        />
      )}

      <Favicon url={tab.url} fallbackTitle={title} size={15} />

      {editing ? (
        <input
          className="field-input"
          autoFocus
          style={{ height: 22, padding: '0 6px', fontSize: 12 }}
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          onBlur={commitRename}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitRename();
            if (e.key === 'Escape') setEditing(false);
          }}
        />
      ) : (
        <span className="tab-row-title">{title}</span>
      )}

      {workTag && (
        <span
          style={{
            fontSize: 9.5,
            padding: '1px 5px',
            borderRadius: 5,
            background: 'var(--accent-bg)',
            color: 'var(--accent)',
            fontWeight: 600,
          }}
        >
          {workTag}
        </span>
      )}

      {tab.isLoading && (
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: 'var(--accent)',
            flexShrink: 0,
          }}
          title="Loading…"
        />
      )}

      {tab.isSleeping && <Moon size={12} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}

      {(tab.isPlayingAudio || tab.isMuted) && (
        <button
          className="tab-close-mini"
          title={tab.isMuted ? 'Unmute Tab' : 'Mute Tab'}
          onClick={(e) => {
            e.stopPropagation();
            postToHost({ type: 'mute_tab', tabId: tab.id });
          }}
        >
          {tab.isMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
        </button>
      )}

      {shortcutNumber != null && shortcutNumber <= 8 && (
        <span className="tab-shortcut-num">{shortcutNumber}</span>
      )}

      <div className="tab-row-actions">
        <button
          className="tab-close-mini"
          title="Close Tab"
          onClick={(e) => {
            e.stopPropagation();
            postToHost({ type: 'close_tab', tabId: tab.id });
          }}
        >
          <X size={12} />
        </button>
      </div>
    </div>
  );
}
