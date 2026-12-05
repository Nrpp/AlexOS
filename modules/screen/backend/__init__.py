"""The screen module's backend: on/off for the Pi's HDMI screen, used by
the phone page at /movil. No ticking - the page asks for /state itself."""

from __future__ import annotations

from typing import Any

from app.core.event_bus import EventBus

from .display import configure
from .router import router

__all__ = ["router", "on_load"]


def on_load(event_bus: EventBus, config: dict[str, Any]) -> None:
    configure(config)
