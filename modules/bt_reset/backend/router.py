from __future__ import annotations

from fastapi import APIRouter

from .bluetooth import get_state, reset

router = APIRouter()


@router.get("/state")
async def state_route() -> dict:
    return await get_state()


@router.post("/reset")
async def reset_route() -> dict:
    return await reset()
