declare global {
  interface Window {
    brexChrome?: {
      postMessage: (msg: string) => void;
    };
    __brexOnHostMessage?: (evOrMsg: unknown) => void;
  }
}

export function postToHost(payload: Record<string, unknown>): void {
  try {
    window.brexChrome?.postMessage(JSON.stringify(payload));
  } catch {
    // Host bridge unavailable in standalone Vite browser preview
  }
}

export type HostMessageHandler = (msg: Record<string, unknown>) => void;

export function attachHostBridge(handler: HostMessageHandler): () => void {
  const receiver = (evOrMsg: unknown) => {
    const raw =
      typeof evOrMsg === 'object' && evOrMsg !== null && 'data' in evOrMsg
        ? (evOrMsg as { data: unknown }).data
        : evOrMsg;
    let parsed: Record<string, unknown> | null = null;
    if (typeof raw === 'string') {
      try {
        parsed = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return;
      }
    } else if (typeof raw === 'object' && raw !== null) {
      parsed = raw as Record<string, unknown>;
    }
    if (parsed) {
      handler(parsed);
    }
  };
  window.__brexOnHostMessage = receiver;
  return () => {
    if (window.__brexOnHostMessage === receiver) {
      delete window.__brexOnHostMessage;
    }
  };
}
