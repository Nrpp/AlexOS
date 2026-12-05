from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Body, HTTPException

from .display import get_state, set_power
from .schedule import last_event
from .schedule import load as load_schedule
from .schedule import save as save_schedule

router = APIRouter()


@router.get("/state")
async def state_route() -> dict:
    return {**(await get_state()), "lastScheduled": dict(last_event)}


@router.post("/on")
async def on_route() -> dict:
    return await set_power(True)


@router.post("/off")
async def off_route() -> dict:
    return await set_power(False)


@router.get("/schedule")
async def get_schedule_route() -> dict:
    return load_schedule()


@router.put("/schedule")
async def put_schedule_route(data: dict[str, Any] = Body(...)) -> dict:
    try:
        return save_schedule(data)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
