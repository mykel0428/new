# Status

## Now: Phase 2, Finn on Open Ultron (`app/`), 2 January 2027

Checked in a Linux test machine, not yet on the owner's laptop. Ollama was a stand-in
that returns fixed answers, so the real models were not tested inside the app.

| Part | Status |
|---|---|
| App starts, chat works from window to (stand-in) model | working in the test machine |
| Finn's live face: blinks, breathes, looks about, ears swing | working in the test machine |
| 30 expressions from the owner's sheet, chosen from the words of his reply | working in the test machine; gentle on purpose, so his face keeps its proportions |
| Large head turns, full body | not started |
| Closed smile while he talks; head and brows follow the sound | working in the test machine, with a test voice |
| Ears rise when he listens | working in the test machine |
| Ear on the side a sound comes from | partial: works in the test machine with a two-channel test sound. Needs a laptop whose two microphones reach the browser separately; otherwise both ears rise. Window only, not the wake-word app |
| Chats are not saved | working in the test machine: kept in memory until Finn closes; `ULTRON_SAVE_CHAT=1` saves them. The phone app still keeps its own ordinary chats |
| 18+ talk switch | partial: switch, limits and privacy checked with a stand-in model; uses an open model (`ULTRON_MATURE_MODEL`) when it is installed, else SEA-LION. On the laptop, 2 Jan 2027: `seamon67/Gemma3-Abliterated` broke its own text and ignored the request, so it was dropped; SEA-LION answered a mild flirt in Taglish. `huihui_ai/qwen3.5-abliterated:4B` not tried yet |
| Making pictures | not started: only an unused cloud tool (DALL-E, needs a paid key) came with the base app |
| SEA-LION for talk, Qwen 4B for tools, files, coding | partial: routing and one tool call ran, real models not tried |
| Tests: server and top-level Python (1,429), interface (669) | passing; other Python test folders not run |
| Filipino voice (Edge TTS, needs internet) | not tested: its host is blocked in the test machine |
| Hearing, wake word | partial: patterns checked, not tried with a voice |
| Filipino yes/no words | partial: draft, the owner must check them |
| Install on the laptop | not started: see `INSTALL_WINDOWS.md` |
| Owner login | not started: the app only listens on the laptop itself |

The older `backend/` below is kept but paused.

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
