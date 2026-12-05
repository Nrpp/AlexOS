"""The screen module's backend: on/off for the Pi's HDMI screen plus its
automatic schedule, both used by the phone page at /movil."""

from __future__ import annotations

import asyncio
from typing import Any

from app.core.event_bus import EventBus

from .display import configure
from .router import router
from .schedule import configure as configure_schedule
from .schedule import run_forever

__all__ = ["router", "on_load"]


def on_load(event_bus: EventBus, config: dict[str, Any]) -> None:
    configure(config)
    configure_schedule(config)
    asyncio.create_task(run_forever())
