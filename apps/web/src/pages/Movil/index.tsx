import { useCallback, useEffect, useState } from "react";

interface ScreenState {
  available: boolean;
  on: boolean | null;
  output: string;
  error: string | null;
  lastScheduled?: { event: "on" | "off" | null; at: string | null };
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

interface DayTimes {
  on: string;
  off: string;
}

interface Schedule {
  enabled: boolean;
  mode: "same" | "weekend";
  weekdays: DayTimes;
  weekend: DayTimes;
}

/** Automatic on/off times (modules/screen schedule). */
function ScheduleCard() {
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  useEffect(() => {
    fetch(`${API}/schedule`)
      .then((response) => (response.ok ? (response.json() as Promise<Schedule>) : Promise.reject()))
      .then(setSchedule)
      .catch(() => setMessage({ text: "No se pudo cargar el horario", error: true }));
  }, []);

  if (!schedule) {
    return message ? <p className="text-caption text-danger">{message.text}</p> : null;
  }

  const update = (patch: Partial<Schedule>) => {
    setSchedule({ ...schedule, ...patch });
    setMessage(null);
  };
  const setTime = (group: "weekdays" | "weekend", event: keyof DayTimes, value: string) =>
    update({ [group]: { ...schedule[group], [event]: value } } as Partial<Schedule>);

  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch(`${API}/schedule`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(schedule),
      });
      const body = (await response.json()) as Schedule | { detail?: string };
      if (!response.ok) throw new Error((body as { detail?: string }).detail || "Error");
      setSchedule(body as Schedule);
      setMessage({ text: "Horario guardado", error: false });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "No se pudo guardar", error: true });
    } finally {
      setSaving(false);
    }
  };

  const row = (label: string, group: "weekdays" | "weekend") => (
    <div className="flex w-full flex-col gap-2">
      <span className="text-caption text-text-secondary">{label}</span>
      <div className="flex gap-3">
        {(["on", "off"] as const).map((event) => (
          <label key={event} className="flex flex-1 flex-col gap-1 text-caption text-text-secondary">
            {event === "on" ? "Encender" : "Apagar"}
            <input
              type="time"
              value={schedule[group][event]}
              onChange={(e) => setTime(group, event, e.target.value)}
              disabled={!schedule.enabled}
              className="rounded-lg bg-background-primary px-3 py-2 text-body text-text-primary disabled:opacity-50"
            />
          </label>
        ))}
      </div>
    </div>
  );

  const modeButton = (mode: Schedule["mode"], label: string) => (
    <button
      type="button"
      onClick={() => update({ mode })}
      disabled={!schedule.enabled}
      className={`flex-1 rounded-full px-3 py-2 text-caption transition-colors duration-base ease-out disabled:opacity-50 ${
        schedule.mode === mode ? "bg-accent-primary text-text-primary" : "text-text-secondary"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex w-full max-w-xs flex-col items-center gap-4 rounded-card bg-surface px-5 py-4">
      <label className="flex w-full items-center justify-between">
        <span className="flex items-center gap-2 text-body font-medium">
          <span className="material-symbols-rounded text-xl" aria-hidden>
            schedule
          </span>
          Horario automático
        </span>
        <input
          type="checkbox"
          checked={schedule.enabled}
          onChange={(e) => update({ enabled: e.target.checked })}
          className="h-5 w-5 accent-accent-primary"
        />
      </label>

      <div className="flex w-full rounded-full bg-background-primary p-1">
        {modeButton("same", "Todos los días igual")}
        {modeButton("weekend", "Distinto el finde")}
      </div>

      {schedule.mode === "same" ? (
        row("Todos los días", "weekdays")
      ) : (
        <>
          {row("Lunes a viernes", "weekdays")}
          {row("Sábado y domingo", "weekend")}
        </>
      )}

      <button
        type="button"
        onClick={() => void save()}
        disabled={saving}
        className="w-full rounded-full bg-accent-primary px-5 py-2 text-body text-text-primary disabled:opacity-50"
      >
        {saving ? "Guardando…" : "Guardar horario"}
      </button>
      {message ? (
        <p className={`text-caption ${message.error ? "text-danger" : "text-text-secondary"}`}>{message.text}</p>
      ) : null}
    </div>
  );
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
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-background-primary px-6 py-10 text-text-primary">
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
        Si la enciendes o apagas aquí, el horario automático la vuelve a cambiar en la siguiente hora programada.
        {state?.lastScheduled?.event && state.lastScheduled.at
          ? ` Último cambio automático: ${state.lastScheduled.event === "on" ? "encendida" : "apagada"} a las ${state.lastScheduled.at.slice(11, 16)}.`
          : ""}
      </p>

      <ScheduleCard />

      <BluetoothCard />
    </div>
  );
}
