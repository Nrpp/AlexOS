"""Bluetooth status + reset for the /movil page.

Status comes from `bluetoothctl show` over the host's system D-Bus
(already mounted for modules/control_center). The reset itself needs
root on the host (driver unbind/bind + restarting bluetoothd), which this
container can't do directly, so it asks systemd over D-Bus to start the
host's bt-reset.service - see host/ and README.md for the one-time
install."""

from __future__ import annotations

import asyncio
import re
import shutil
from typing import Any

UNIT = "bt-reset.service"


async def _run(*args: str, timeout: float = 30) -> tuple[int, str]:
    if shutil.which(args[0]) is None:
        return 127, f"{args[0]} not installed"
    proc = await asyncio.create_subprocess_exec(
        *args, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT
    )
    try:
        out, _ = await asyncio.wait_for(proc.communicate(), timeout=timeout)
    except asyncio.TimeoutError:
        proc.kill()
        return 124, f"{args[0]} timed out"
    return proc.returncode or 0, out.decode(errors="replace")


def parse_powered(show: str) -> bool | None:
    match = re.search(r"(?m)^\s*Powered:\s*(yes|no)", show)
    return None if match is None else match.group(1) == "yes"


async def get_state() -> dict[str, Any]:
    code, out = await _run("bluetoothctl", "show", timeout=10)
    powered = parse_powered(out) if code == 0 else None
    installed_code, _ = await _run(
        "busctl", "--system", "call", "org.freedesktop.systemd1", "/org/freedesktop/systemd1",
        "org.freedesktop.systemd1.Manager", "GetUnitFileState", "s", UNIT, timeout=10,
    )
    return {"powered": powered, "resetAvailable": installed_code == 0}


async def reset() -> dict[str, Any]:
    # --wait isn't available over plain StartUnit; JobRemoved would need a
    # signal subscription. Start it, then poll Powered for up to ~20 s.
    code, out = await _run(
        "busctl", "--system", "call", "org.freedesktop.systemd1", "/org/freedesktop/systemd1",
        "org.freedesktop.systemd1.Manager", "StartUnit", "ss", UNIT, "replace", timeout=10,
    )
    if code != 0:
        return {**(await get_state()), "error": out.strip()[:200] or "could not start bt-reset.service"}
    for _ in range(20):
        await asyncio.sleep(1)
        state = await get_state()
        if state["powered"]:
            return {**state, "error": None}
    return {**(await get_state()), "error": "Bluetooth did not come back"}
