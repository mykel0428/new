# Sino ang Totoo?

Roblox game: may nilalang na si Gaya na nanggagaya ng mga tao sa Barangay Salamin. Hanapin kung sino ang totoo.

## Paano laruin

1. Buksan ang `SinoAngTotoo.rbxlx` sa Roblox Studio (PC o Mac).
2. Pindutin ang **Play** (F5). Ang mapa ay ginagawa ng script, kaya walang makikita bago mag-Play.
3. **E** = kausapin, **F** (hold) = ituro. Isang pili lang bawat kabanata. Sa mobile, pindutin ang button.

Para ma-publish: File > Publish to Roblox.

## Mga file

- `src/Kuwento.luau` - story, hint, at oras (dito mag-edit ng teksto)
- `src/Palaisipan.luau` - random na mga pagsubok
- `src/Mundo.luau` - mapa at mga tauhan
- `src/GameServer.server.luau` - takbo ng laro at puntos
- `src/GameClient.client.luau` - UI

Pagkatapos mag-edit sa `src/`: `python3 build.py`

Tests: `luau tests/palaisipan.luau` at `lune run tests/simulasyon`
