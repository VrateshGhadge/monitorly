const MIN_RETRY_MS = 1_000;
const MAX_RETRY_MS = 30_000;

// The server sends a heartbeat every 25 seconds. A full minute of silence means
// the connection is dead, even if the browser hasn't noticed (e.g. after sleep).
const SILENCE_LIMIT_MS = 60_000;

interface EventStreamOptions {
  url: string;
  onEvent: (event: string) => void;
  /** Called when the stream is back after a drop, to load what was missed. */
  onReconnect: () => void;
}

/**
 * Opens a Server-Sent Events stream and keeps it open, reconnecting with a
 * growing delay whenever it drops. Returns a function that closes it.
 */
export function openEventStream({
  url,
  onEvent,
  onReconnect,
}: EventStreamOptions): () => void {
  let stopped = false;
  let hasDropped = false;
  let retryMs = MIN_RETRY_MS;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let connection: AbortController | undefined;

  // Resolves when the server ends the stream, throws when it breaks.
  const readStream = async (token: string) => {
    const current = new AbortController();
    connection = current;

    let silenceTimer: ReturnType<typeof setTimeout> | undefined;
    const restartSilenceTimer = () => {
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(() => current.abort(), SILENCE_LIMIT_MS);
    };

    restartSilenceTimer();

    try {
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "text/event-stream",
        },
        signal: current.signal,
      });

      if (response.status === 401) {
        // Retrying can't help until the user signs in again.
        stopped = true;
        window.dispatchEvent(new Event("auth:session-expired"));
        return;
      }

      if (!response.ok || !response.body) {
        throw new Error(`Unexpected response: ${response.status}`);
      }

      if (hasDropped) {
        hasDropped = false;
        onReconnect();
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) return;

        restartSilenceTimer();

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        events.forEach(onEvent);
      }
    } finally {
      clearTimeout(silenceTimer);
    }
  };

  const connect = async () => {
    const token = localStorage.getItem("monitorly.token");
    if (!token) return;

    const startedAt = Date.now();

    try {
      await readStream(token);
    } catch (error) {
      if (!stopped) console.warn("[SSE] Connection lost:", error);
    }

    if (stopped) return;

    // Only a connection that lasted counts as healthy. Otherwise a server that
    // accepts and drops us right away would be retried every second.
    if (Date.now() - startedAt > SILENCE_LIMIT_MS) retryMs = MIN_RETRY_MS;

    hasDropped = true;
    retryTimer = setTimeout(connect, retryMs);
    retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
  };

  void connect();

  return () => {
    stopped = true;
    clearTimeout(retryTimer);
    connection?.abort();
  };
}
