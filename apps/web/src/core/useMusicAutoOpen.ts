import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MUSIC_URL } from "../app/navigation";

const RETRY_MS = 5_000;

/**
 * Listens to CarPi's WebSocket and opens the music page when it asks to
 * (`{"type": "event", "event": "open"}` - sent when "poner música" is
 * triggered from Google Home / Sinric). Reconnects quietly if CarPi is
 * restarted or not running.
 *
 * Call this once (in AppShell), like useIdleRedirect.
 */
export function useMusicAutoOpen(): void {
  const navigate = useNavigate();

  useEffect(() => {
    const url = new URL("/ws", MUSIC_URL);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    let socket: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    const connect = () => {
      socket = new WebSocket(url);
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(String(event.data)) as { type?: string; event?: string };
          if (message.type === "event" && message.event === "open") navigate("/music");
        } catch {
          /* not JSON - ignore */
        }
      };
      socket.onclose = () => {
        if (!stopped) retry = setTimeout(connect, RETRY_MS);
      };
    };
    connect();

    return () => {
      stopped = true;
      if (retry) clearTimeout(retry);
      socket?.close();
    };
    // navigate is stable for the app's lifetime (react-router).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
