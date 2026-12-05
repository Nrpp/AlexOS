from __future__ import annotations

from fastapi import APIRouter

from .display import get_state, set_power

router = APIRouter()


@router.get("/state")
async def state_route() -> dict:
    return await get_state()


@router.post("/on")
async def on_route() -> dict:
    return await set_power(True)


@router.post("/off")
async def off_route() -> dict:
    return await set_power(False)
