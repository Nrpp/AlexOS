import { useCallback, useEffect, useState } from "react";

interface ScreenState {
  available: boolean;
  on: boolean | null;
  output: string;
  error: string | null;
}

// Same origin on purpose: nginx proxies /api/screen/ to modules/screen
// (apps/web/nginx.conf), so this works from a phone on the LAN, where
// the dashboard's baked-in API host (localhost:8000) doesn't.
const API = "/api/screen";

/**
 * Phone page (http://<pi>:8090/movil): turn the Pi's screen on/off with
 * the same wlr-randr command the nightly cron uses. Standalone - no
 * Status Bar / Dock / presence lock, so it's usable from a phone.
 */
export default function MovilPage() {
  const [state, setState] = useState<ScreenState | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API}/state`);
      if (!response.ok) throw new Error(String(response.status));
      setState((await response.json()) as ScreenState);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
    const interval = setInterval(() => void load(), 10_000);
    return () => clearInterval(interval);
  }, [load]);

  const toggle = async () => {
    if (!state?.available || busy) return;
    setBusy(true);
    try {
      const response = await fetch(`${API}/${state.on ? "off" : "on"}`, { method: "POST" });
      if (!response.ok) throw new Error(String(response.status));
      setState((await response.json()) as ScreenState);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const on = state?.on === true;
  const status = failed
    ? "No se puede contactar con AlexOS"
    : !state
      ? "Comprobando…"
      : !state.available
        ? "No se puede controlar la pantalla"
        : on
          ? "Encendida"
          : "Apagada";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-10 bg-background-primary px-6 text-text-primary">
      <div className="text-center">
        <h1 className="text-title font-semibold">Pantalla</h1>
        <p className="mt-2 text-body text-text-secondary">{status}</p>
      </div>

      <button
        type="button"
        onClick={() => void toggle()}
        disabled={!state?.available || busy}
        aria-label={on ? "Apagar la pantalla" : "Encender la pantalla"}
        className={`flex h-44 w-44 flex-col items-center justify-center gap-2 rounded-full text-body font-medium shadow-soft transition-colors duration-base ease-out disabled:opacity-50 ${
          on ? "bg-accent-primary text-text-primary" : "bg-surface text-text-secondary"
        }`}
      >
        <span className={`material-symbols-rounded text-6xl ${busy ? "animate-pulse" : ""}`} aria-hidden>
          power_settings_new
        </span>
        {busy ? "…" : on ? "Apagar" : "Encender"}
      </button>

      {state?.error && state.available ? <p className="text-caption text-danger">{state.error}</p> : null}
      <p className="max-w-xs text-center text-caption text-text-secondary">
        Usa el mismo comando que la automatización de la noche. Si la apagas aquí, a las 8:00 se vuelve a
        encender sola.
      </p>
    </div>
  );
}
