import { ExternalLink, FolderOpen, Trash2 } from 'lucide-react';
import { ArcProgressBar } from '../../components/ArcProgressBar';
import { postToHost } from '../../services/ipc';
import { useBrowserStore } from '../../stores/browserStore';
import { formatBytes } from '../../utils/browser';

export function DownloadsPage() {
  const snapshot = useBrowserStore((s) => s.snapshot);
  if (!snapshot) return null;

  return (
    <div className="internal-page">
      <div style={{ maxWidth: 880, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{ fontSize: 22, fontWeight: 700 }}>Downloads</h2>
          <button
            className="btn btn-danger"
            onClick={() => postToHost({ type: 'download_clear' })}
          >
            <Trash2 size={13} /> Clear Finished
          </button>
        </div>

        <div className="card-section">
          {snapshot.downloads.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No downloads recorded yet.</p>
          ) : (
            snapshot.downloads.map((d) => (
              <div key={d.id} className="setting-row" style={{ alignItems: 'center' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{d.fileName}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    {d.state} · {formatBytes(d.completedBytes)}
                    {d.totalBytes > 0 ? ` / ${formatBytes(d.totalBytes)}` : ''} ·{' '}
                    {d.destinationPath}
                  </div>
                  <ArcProgressBar
                    completedBytes={d.completedBytes}
                    totalBytes={d.totalBytes}
                    state={d.state}
                  />
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-sm"
                    onClick={() => postToHost({ type: 'download_open', id: d.id })}
                  >
                    <ExternalLink size={12} /> Open
                  </button>
                  <button
                    className="btn btn-sm"
                    onClick={() => postToHost({ type: 'download_reveal', id: d.id })}
                  >
                    <FolderOpen size={12} /> Reveal
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
