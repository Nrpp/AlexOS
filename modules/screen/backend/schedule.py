"""Automatic on/off schedule for the screen (replaces the old crontab
lines `0 23 * * * ... --off` / `0 8 * * * ... --on`).

Two modes:
  - "same": every day uses `weekdays`.
  - "weekend": Monday-Friday use `weekdays`, Saturday-Sunday `weekend`.
Each event belongs to the day it fires on (an "off" at 00:30 on Sunday
uses Sunday's times). Stored as JSON in the API's persisted data volume."""

from __future__ import annotations

import asyncio
import json
import logging
import re
from datetime import datetime
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

from .display import set_power

log = logging.getLogger(__name__)

TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
CHECK_SECONDS = 20

DEFAULT_SCHEDULE: dict[str, Any] = {
    "enabled": True,
    "mode": "same",
    "weekdays": {"on": "08:00", "off": "23:00"},
    "weekend": {"on": "10:00", "off": "23:59"},
}

# Last thing the scheduler did, for /state and the phone page.
last_event: dict[str, Any] = {"event": None, "at": None}

_settings: dict[str, Any] = {
    "path": Path("/srv/api/data/screen_schedule.json"),
    "timezone": "Europe/Madrid",
}


def configure(config: dict[str, Any]) -> None:
    if config.get("schedulePath"):
        _settings["path"] = Path(config["schedulePath"])
    if config.get("timezone"):
        _settings["timezone"] = config["timezone"]


def validate(data: Any) -> dict[str, Any]:
    """Returns a clean schedule or raises ValueError with a Spanish message."""
    if not isinstance(data, dict):
        raise ValueError("Horario no válido")
    mode = data.get("mode")
    if mode not in ("same", "weekend"):
        raise ValueError("Modo no válido")
    clean: dict[str, Any] = {"enabled": bool(data.get("enabled")), "mode": mode}
    for key in ("weekdays", "weekend"):
        times = data.get(key) or {}
        for event in ("on", "off"):
            value = str(times.get(event, ""))
            if not TIME_RE.match(value):
                raise ValueError(f"Hora no válida: {value or '(vacía)'}")
        if times["on"] == times["off"]:
            raise ValueError("Encender y apagar no pueden ser a la misma hora")
        clean[key] = {"on": times["on"], "off": times["off"]}
    return clean


def load() -> dict[str, Any]:
    try:
        return validate(json.loads(_settings["path"].read_text(encoding="utf-8")))
    except FileNotFoundError:
        return json.loads(json.dumps(DEFAULT_SCHEDULE))
    except (ValueError, OSError) as error:
        log.warning("screen schedule unreadable, using defaults: %s", error)
        return json.loads(json.dumps(DEFAULT_SCHEDULE))


def save(data: Any) -> dict[str, Any]:
    clean = validate(data)
    path: Path = _settings["path"]
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(clean, indent=2), encoding="utf-8")
    return clean


def times_for(schedule: dict[str, Any], weekday: int) -> dict[str, str]:
    """weekday: Monday=0 ... Sunday=6."""
    if schedule["mode"] == "weekend" and weekday >= 5:
        return schedule["weekend"]
    return schedule["weekdays"]


def due_event(schedule: dict[str, Any], now: datetime) -> str | None:
    """"on"/"off" if one is scheduled for this exact minute, else None."""
    if not schedule["enabled"]:
        return None
    times = times_for(schedule, now.weekday())
    hhmm = now.strftime("%H:%M")
    for event in ("on", "off"):
        if times[event] == hhmm:
            return event
    return None


async def run_forever() -> None:
    fired: str | None = None  # "YYYY-MM-DD HH:MM on/off" already done
    while True:
        try:
            now = datetime.now(ZoneInfo(_settings["timezone"]))
            event = due_event(load(), now)
            key = f"{now:%Y-%m-%d %H:%M} {event}"
            if event and key != fired:
                fired = key
                state = await set_power(event == "on")
                last_event.update(event=event, at=now.isoformat(timespec="minutes"))
                log.info("screen schedule: %s -> %s", event, state)
        except Exception as error:  # never let the loop die
            log.warning("screen schedule tick failed: %s", error)
        await asyncio.sleep(CHECK_SECONDS)
