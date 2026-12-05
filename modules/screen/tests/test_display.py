import importlib.util
import sys
from pathlib import Path

_MODULE_NAME = "alexos_test_screen_display"
_MODULE_PATH = Path(__file__).parent.parent / "backend" / "display.py"


def _load_module():
    spec = importlib.util.spec_from_file_location(_MODULE_NAME, _MODULE_PATH)
    module = importlib.util.module_from_spec(spec)
    sys.modules[_MODULE_NAME] = module
    spec.loader.exec_module(module)
    return module


display = _load_module()

_LISTING = """NOOP-1 "Headless output 2"
  Make: (null)
  Enabled: yes
  Modes:
    1920x1080 px (current)
HDMI-A-1 "Some Monitor (HDMI-A-1)"
  Make: Some
  Enabled: no
  Modes:
    1600x900 px, 60.000000 Hz (preferred, current)
"""


def test_parse_enabled_reads_the_right_output() -> None:
    assert display.parse_enabled(_LISTING, "HDMI-A-1") is False
    assert display.parse_enabled(_LISTING, "NOOP-1") is True


def test_parse_enabled_unknown_output() -> None:
    assert display.parse_enabled(_LISTING, "HDMI-A-2") is None
