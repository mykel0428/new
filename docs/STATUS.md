# Status

Paused by the owner on 30 December 2026 (weekly usage limit). Phase 2 is approved.

| Item | State |
|---|---|
| Architecture, Finn's identity | Done |
| Models | Chosen by the owner: SEA-LION v4 4B for talk and voice; Qwen3.5 4B to be tried for tools, files and coding (thinking off) |
| Login and chat backend | **Not started.** Only the tests exist (`backend/tests`), and they fail as expected because `backend/finn/app.py` is an empty shell |
| Web page, Windows launcher | Not started |
| Memory, model manager, monitoring, backup | Not started |

## Resume here

1. Write the backend until `cd backend && uv run pytest` passes.
2. Build a simple React page for login and chat.
3. Add a double-click Windows launcher and check it on a Windows runner.
4. Then memory, model manager, monitoring, backup.

Keep user data in `%LOCALAPPDATA%\FinnAI`, outside the code folder, so updates never overwrite it.
