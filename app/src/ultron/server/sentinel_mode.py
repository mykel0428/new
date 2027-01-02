"""Finn's look: his own face (saved as "humanoid"), or the orb.

The choice is saved here; the Finn window reads it and draws his face in place of
the orb. The desktop app reports its voice state so the face also reacts to
wake-word conversations.
"""

from __future__ import annotations

import json
import time
from typing import Any

from ultron.core.paths import get_config_dir

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "sentinel_mode",
            "description": (
                "Switch Finn's look between his own face (also called humanoid, "
                "human version, avatar) and the orb. on=true shows his face, "
                "on=false the orb."
            ),
            "parameters": {
                "type": "object",
                "properties": {"on": {"type": "boolean"}},
            },
        },
    },
]
NAMES = {t["function"]["name"] for t in TOOLS}

_FILE = get_config_dir() / "ultron-look.json"
_presence = {"state": "idle", "at": 0.0}


def look() -> str:
    try:
        return json.loads(_FILE.read_text())["look"]
    except Exception:
        return "humanoid"  # Finn's own face


def set_look(value: str) -> None:
    _FILE.parent.mkdir(parents=True, exist_ok=True)
    _FILE.write_text(json.dumps({"look": value}))


def set_presence(state: str) -> None:
    _presence.update(state=state, at=time.time())


def last_presence() -> dict[str, Any]:
    """The desktop app's last report and how old it is. Stale is not news: a state from
    ten minutes ago says nothing about the microphone now, so the age comes with it."""
    return {
        "state": _presence["state"],
        "at": _presence["at"],
        "age": time.time() - _presence["at"],
    }


def presence() -> dict[str, Any]:
    # A desktop app that stopped reporting is treated as idle.
    fresh = time.time() - _presence["at"] < 120
    return {"state": _presence["state"] if fresh else "idle", "look": look()}


def run(name: str, args: dict[str, Any], said: str) -> str:
    on = args.get("on") is not False
    set_look("humanoid" if on else "orb")
    return "Nandito na ako." if on else "Sige, orb muna."
