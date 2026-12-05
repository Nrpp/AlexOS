import importlib.util
import sys
import types
from datetime import datetime
from pathlib import Path

import pytest

_BACKEND = Path(__file__).parent.parent / "backend"


def _load_schedule():
    # schedule.py does `from .display import set_power`; load it as part of a
    # throwaway package so the relative import resolves without the app.
    package = types.ModuleType("alexos_test_screen_pkg")
    package.__path__ = [str(_BACKEND)]
    sys.modules["alexos_test_screen_pkg"] = package
    for name in ("display", "schedule"):
        spec = importlib.util.spec_from_file_location(f"alexos_test_screen_pkg.{name}", _BACKEND / f"{name}.py")
        module = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = module
        spec.loader.exec_module(module)
    return sys.modules["alexos_test_screen_pkg.schedule"]


schedule = _load_schedule()

_SCHEDULE = {
    "enabled": True,
    "mode": "weekend",
    "weekdays": {"on": "08:00", "off": "23:00"},
    "weekend": {"on": "10:00", "off": "00:30"},
}


def test_weekday_and_weekend_times() -> None:
    friday = datetime(2026, 12, 4, 23, 0)
    saturday = datetime(2026, 12, 5, 10, 0)
    sunday_late = datetime(2026, 12, 6, 0, 30)
    assert schedule.due_event(_SCHEDULE, friday) == "off"
    assert schedule.due_event(_SCHEDULE, saturday) == "on"
    assert schedule.due_event(_SCHEDULE, sunday_late) == "off"
    assert schedule.due_event(_SCHEDULE, datetime(2026, 12, 5, 8, 0)) is None  # weekday time, but Saturday


def test_same_mode_ignores_weekend() -> None:
    same = {**_SCHEDULE, "mode": "same"}
    assert schedule.due_event(same, datetime(2026, 12, 5, 8, 0)) == "on"


def test_disabled_never_fires() -> None:
    assert schedule.due_event({**_SCHEDULE, "enabled": False}, datetime(2026, 12, 4, 23, 0)) is None


def test_validate_rejects_bad_times() -> None:
    with pytest.raises(ValueError):
        schedule.validate({**_SCHEDULE, "weekdays": {"on": "25:00", "off": "23:00"}})
    with pytest.raises(ValueError):
        schedule.validate({**_SCHEDULE, "weekdays": {"on": "08:00", "off": "08:00"}})
    assert schedule.validate(_SCHEDULE)["weekend"]["off"] == "00:30"


def test_save_and_load_roundtrip(tmp_path: Path) -> None:
    schedule.configure({"schedulePath": str(tmp_path / "s.json")})
    schedule.save(_SCHEDULE)
    assert schedule.load() == _SCHEDULE
