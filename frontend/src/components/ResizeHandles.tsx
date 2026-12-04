import { postToHost } from '../services/ipc';

const EDGES: Array<{ edge: string; cls: string }> = [
  { edge: 'top', cls: 'resize-edge resize-n' },
  { edge: 'bottom', cls: 'resize-edge resize-s' },
  { edge: 'left', cls: 'resize-edge resize-w' },
  { edge: 'right', cls: 'resize-edge resize-e' },
  { edge: 'topLeft', cls: 'resize-edge resize-nw' },
  { edge: 'topRight', cls: 'resize-edge resize-ne' },
  { edge: 'bottomLeft', cls: 'resize-edge resize-sw' },
  { edge: 'bottomRight', cls: 'resize-edge resize-se' },
];

export function ResizeHandles() {
  return (
    <>
      {EDGES.map((e) => (
        <div
          key={e.edge}
          className={e.cls}
          onMouseDown={(ev) => {
            ev.preventDefault();
            postToHost({ type: 'window_resize', edge: e.edge });
          }}
        />
      ))}
    </>
  );
}
