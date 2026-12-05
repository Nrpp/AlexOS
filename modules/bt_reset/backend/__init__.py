"""The bt_reset module's backend: Bluetooth status and a reset button for
the phone page at /movil. Nothing runs in the background."""

from __future__ import annotations

from typing import Any

from app.core.event_bus import EventBus

from .router import router

__all__ = ["router", "on_load"]


def on_load(event_bus: EventBus, config: dict[str, Any]) -> None:
    return None
