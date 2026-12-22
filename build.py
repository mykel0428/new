#!/usr/bin/env python3
"""Pinagsasama ang src/ sa isang SinoAngTotoo.rbxlx. Gamit: python3 build.py"""
from pathlib import Path

ROOT = Path(__file__).parent
count = 0


def item(cls, name, source=None, children=""):
    global count
    count += 1
    props = f'<string name="Name">{name}</string>'
    if source:
        code = (ROOT / "src" / source).read_text(encoding="utf-8")
        assert "]]>" not in code
        props += f'<ProtectedString name="Source"><![CDATA[{code}]]></ProtectedString>'
    return f'<Item class="{cls}" referent="RBX{count}"><Properties>{props}</Properties>{children}</Item>\n'


server = (
    item("Script", "GameServer", "GameServer.server.luau")
    + item("ModuleScript", "Kuwento", "Kuwento.luau")
    + item("ModuleScript", "Palaisipan", "Palaisipan.luau")
    + item("ModuleScript", "Mundo", "Mundo.luau")
)
client = item("LocalScript", "GameClient", "GameClient.client.luau")
body = (
    item("Workspace", "Workspace")
    + item("ServerScriptService", "ServerScriptService", children=server)
    + item("StarterPlayer", "StarterPlayer", children=item("StarterPlayerScripts", "StarterPlayerScripts", children=client))
)
out = ROOT / "SinoAngTotoo.rbxlx"
out.write_text(f'<roblox version="4">\n{body}</roblox>\n', encoding="utf-8")
print("Nagawa:", out.name, out.stat().st_size, "bytes")
