import importlib.util
import json
import sys
from pathlib import Path

_MODULE_NAME = "alexos_test_bt_reset_bluetooth"
_MODULE_PATH = Path(__file__).parent.parent / "backend" / "bluetooth.py"


def _load_module():
    spec = importlib.util.spec_from_file_location(_MODULE_NAME, _MODULE_PATH)
    module = importlib.util.module_from_spec(spec)
    sys.modules[_MODULE_NAME] = module
    spec.loader.exec_module(module)
    return module


bluetooth = _load_module()


def test_parse_powered() -> None:
    assert bluetooth.parse_powered("Controller AA (public)\n\tPowered: yes\n") is True
    assert bluetooth.parse_powered("Controller AA (public)\n\tPowered: no\n\tPowerState: on\n") is False
    assert bluetooth.parse_powered("No default controller available") is None


def test_manifest() -> None:
    manifest = json.loads((Path(__file__).parent.parent / "manifest.json").read_text())
    assert manifest["name"] == "bt_reset"
