"""Runs `wlr-randr` against the Pi's own Wayland session.

The API runs in Docker, so docker-compose bind-mounts the host's
/run/user (with rslave propagation, so the user's tmpfs shows up even if
it's mounted after the container starts) at /host-run-user; `runtimeDir`
in config.json points at the user's directory inside it. Same command as
the nightly cron (`wlr-randr --output HDMI-A-1 --off` / `--on`)."""

from __future__ import annotations

import asyncio
import os
import re
import shutil
from typing import Any

_config: dict[str, Any] = {
    "output": "HDMI-A-1",
    "waylandDisplay": "wayland-0",
    "runtimeDir": "/host-run-user/1000",
}


def configure(config: dict[str, Any]) -> None:
    _config.update(config)


def output_name() -> str:
    return _config["output"]


async def _wlr_randr(*args: str) -> tuple[int, str]:
    if shutil.which("wlr-randr") is None:
        return 127, "wlr-randr not installed"
    env = {
        **os.environ,
        "XDG_RUNTIME_DIR": _config["runtimeDir"],
        "WAYLAND_DISPLAY": _config["waylandDisplay"],
    }
    proc = await asyncio.create_subprocess_exec(
        "wlr-randr", *args, env=env, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT
    )
    try:
        out, _ = await asyncio.wait_for(proc.communicate(), timeout=10)
    except asyncio.TimeoutError:
        proc.kill()
        return 124, "wlr-randr timed out"
    return proc.returncode or 0, out.decode(errors="replace")


def parse_enabled(listing: str, output: str) -> bool | None:
    """From `wlr-randr` output: is `output` enabled? None if it isn't listed."""
    blocks = re.split(r"(?m)^(?=\S)", listing)
    for block in blocks:
        if block.split(" ", 1)[0].strip() == output:
            match = re.search(r"(?m)^\s+Enabled:\s*(yes|no)", block)
            return None if match is None else match.group(1) == "yes"
    return None


async def get_state() -> dict[str, Any]:
    code, out = await _wlr_randr()
    if code != 0:
        return {"available": False, "on": None, "output": output_name(), "error": out.strip()[:200]}
    on = parse_enabled(out, output_name())
    if on is None:
        return {"available": False, "on": None, "output": output_name(), "error": "output not found"}
    return {"available": True, "on": on, "output": output_name(), "error": None}


async def set_power(on: bool) -> dict[str, Any]:
    code, out = await _wlr_randr("--output", output_name(), "--on" if on else "--off")
    state = await get_state()
    if code != 0 and state["error"] is None:
        state["error"] = out.strip()[:200]
    return state
