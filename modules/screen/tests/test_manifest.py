import json
from pathlib import Path

MANIFEST_PATH = Path(__file__).parent.parent / "manifest.json"


def test_manifest_is_valid_json() -> None:
    manifest = json.loads(MANIFEST_PATH.read_text())
    assert manifest["name"] == "screen"
    assert manifest["version"]
