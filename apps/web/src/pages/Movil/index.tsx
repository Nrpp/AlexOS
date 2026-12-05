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
const BT_API = "/api/bluetooth";

interface BluetoothState {
  powered: boolean | null;
  resetAvailable: boolean;
  error?: string | null;
}

/** Bluetooth status + "Reiniciar Bluetooth" (modules/bt_reset). */
function BluetoothCard() {
  const [state, setState] = useState<BluetoothState | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${BT_API}/state`);
      if (!response.ok) throw new Error(String(response.status));
      setState((await response.json()) as BluetoothState);
    } catch {
      setState(null);
    }
  }, []);

  useEffect(() => {
    void load();
    const interval = setInterval(() => void load(), 10_000);
    return () => clearInterval(interval);
  }, [load]);

  const reset = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`${BT_API}/reset`, { method: "POST" });
      if (!response.ok) throw new Error(String(response.status));
      const next = (await response.json()) as BluetoothState;
      setState(next);
      setMessage(next.powered ? "Bluetooth reiniciado. Vuelve a conectar el móvil." : "No ha vuelto. Prueba otra vez o reinicia la Pi.");
    } catch {
      setMessage("No se pudo reiniciar.");
    } finally {
      setBusy(false);
    }
  };

  const status = !state
    ? "Comprobando…"
    : state.powered === true
      ? "Funciona"
      : state.powered === false
        ? "No funciona"
        : "Sin datos";

  return (
    <div className="flex w-full max-w-xs flex-col items-center gap-3 rounded-card bg-surface px-5 py-4 text-center">
      <div className="flex items-center gap-2">
        <span className="material-symbols-rounded text-xl" aria-hidden>
          bluetooth
        </span>
        <span className="text-body font-medium">Bluetooth</span>
        <span
          className={`h-2 w-2 rounded-full ${state?.powered ? "bg-success" : state?.powered === false ? "bg-danger" : "bg-warning"}`}
          aria-hidden
        />
        <span className="text-caption text-text-secondary">{status}</span>
      </div>
      {state && !state.resetAvailable ? (
        <p className="text-caption text-text-secondary">Falta instalar el servicio de reinicio en la Pi.</p>
      ) : (
        <button
          type="button"
          onClick={() => void reset()}
          disabled={busy || !state}
          className="rounded-full bg-background-primary px-5 py-2 text-body transition-colors duration-base ease-out hover:bg-surface-hover disabled:opacity-50"
        >
          {busy ? "Reiniciando… (unos 10 s)" : "Reiniciar Bluetooth"}
        </button>
      )}
      {message ? <p className="text-caption text-text-secondary">{message}</p> : null}
    </div>
  );
}

/**
 * Phone page (http://<pi>:8090/movil): turn the Pi's screen on/off with
 * the same wlr-randr command the nightly cron uses, and reset Bluetooth
 * when the chip hangs. Standalone - no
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

      <BluetoothCard />
    </div>
  );
}
