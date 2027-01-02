# FINN AI: architecture proposal

> **Update, 2 January 2027.** The owner approved this design in December, then asked for
> Finn to be built on Open Ultron. `app/` now holds that version and replaces the "own
> small core" plan below where the two differ. What changed is in `app/FINN_CHANGES.md`.

**Status: waiting for the owner's approval. No application code exists yet.** Research date: 30 December 2026.

## 1. Main decisions

1. **One Python program, not many services.** A FastAPI backend holds chat, memory, agents, workflows and security. Beside it run only Ollama and a voice process. With 16 GB of RAM, every extra service takes memory from the model.
2. **Runs directly on Windows.** Docker is not required for normal use.
3. **One database file (SQLite)**, including memory search. One file to back up and restore.
4. **One web interface, three packages.** The same React app is the website, the EXE (Tauri) and the APK (Capacitor).
5. **One Finn.** The 14 agents in the brief are 14 *skill profiles* (instructions plus allowed tools) used by one task engine.
6. **Safety is in the code.** The model can only request a tool. The backend decides whether it runs.
7. **Remote access through Tailscale only.** No port is opened to the internet.

## 2. What the reference videos show

| Video | What it shows | What Finn takes from it |
|---|---|---|
| "Turn Claude into Jarvis" (1:48) | A real setup: dashboard, skill buttons, local voice (Whisper and Kokoro), a router that picks the model, Obsidian notes as memory, usage meter | Main model for Finn. It runs on **Claude Code and Codex, which are cloud services**; Finn's equivalent is local |
| Animated interfaces (0:18) | Particle heads, orbs, hand gestures near a webcam, one display mirrored on a phone. Music only, no explanation | Visual mood, and a state shown on screen (idle, listening). Hand gestures are not in the brief and stay out |
| "Gym won't cancel" (0:50) | A staged story: voice call, a letter drafted and mailed, a phone call made. It ends with a community promotion | Voice-first use and reporting back later. Nothing in it proves the actions were real |

The first video's request flow is worth copying. Its diagram sorts each request into three tiers: (1) rules and saved data, with no AI and an instant answer; (2) a small, fast model; (3) real work, run by an agent in the background. Its "skill backbone" follows one path: repeated task → skill → automation once it is reliable.

## 3. Repository comparison

Versions are from PyPI, npm, crates.io and Git tags on the research date. "Last commit" is the default branch.

| Project | Version / last commit | License | Decision |
|---|---|---|---|
| Ollama | 0.40.26 / 29 Dec 2026 | MIT | **Use.** Model runtime with a local API |
| Open WebUI | 0.14.3 / 18 Dec 2026 | Own license; branding must stay above 50 users per 30 days | **Study only.** A complete app of its own; Finn would sit inside someone else's product |
| OpenHands | 1.60.0 / 28 Dec 2026 | MIT (repository licence file) | **Not now.** Now a control centre for coding agents. Possible Coding Studio link later |
| OpenAgent | 2.95.1 / 20 Dec 2026 | Apache-2.0 | **Study only.** Closest to this brief, but a full product with its own server and interface |
| LangGraph | 1.3.6 / 29 Dec 2026 | MIT | **Hold.** Good at pause and resume; a small engine on our own tables is enough at first |
| Letta | 0.16.8 / 18 Oct 2026 | Apache-2.0 | **Skip.** The linked repository is retired; its README sends users to `letta-code` |
| Whisper (OpenAI) | 20250625 | MIT | **Use through faster-whisper** 1.2.1 (MIT) |
| Piper | 1.9.3 / 28 Dec 2026 | **GPL-3.0** | **Fallback only.** No Filipino voice, and it is asking for maintainers |
| Browser Use | 1.0.12 / 26 Dec 2026 | MIT | **Later, optional.** AI-led browsing asks a lot of a small local model |
| Playwright | 1.66.1 / 29 Dec 2026 | Apache-2.0 | **Use.** Predictable, scripted browser steps |
| Tauri | 2.13.1 / 28 Dec 2026 | MIT or Apache-2.0 | **Use.** Lighter than Electron, which ships its own browser |
| Capacitor | 9.2.1 / 29 Dec 2026 | MIT | **Use.** Reuses the web app |

Added to the list: **Kokoro** (Apache-2.0) for speech, **sqlite-vec** 0.1.9 (MIT/Apache-2.0) for memory search. ChromaDB 1.5.9 works too, but would be a second store to back up and keep in step. sqlite-vec is still before 1.0, so it sits behind an interface, and embeddings can be rebuilt at any time.

Not yet done: a security-advisory review of each dependency. That happens when versions are locked in Phase 2.

## 4. Laptop

Reported by the owner on 30 December 2026:

| Part | Found | Effect on Finn |
|---|---|---|
| Model | ASUS TUF Gaming F15 FX506LH, Windows 11 | Suitable as the master device for one person |
| CPU | Core i5-10300H, 4 cores / 8 threads | Speech work runs here; only one heavy job at a time |
| RAM | 16 GB | Enough for the first release without Docker |
| GPU | GTX 1650, 4 GB; about 3.2 GB free with normal apps open | **Main limit.** Decides the model size |
| Disk | 453 GB, **39 GB free** | **Second limit.** The earlier 30–100 GB model budget does not fit |
| Temperature | GPU at 77 °C while nearly idle (4% use, 6 W) | Hot before any AI work. Cooling needs a check first |

### Models for this laptop

Sizes are from the Ollama library listing. Confirm them at download, then measure.

| Role | Model | Size | Expectation |
|---|---|---|---|
| Live chat and voice, first candidate | `aisingapore/Gemma-SEA-LION-v4-4B-VL` | 3.3 GB | Filipino is a listed language. May spill partly to the CPU |
| Tools and harder tasks, candidate | `qwen3.5:4b` | about 3.4 GB | Supports tools. May spill partly to the CPU |
| Hearing | faster-whisper `small`, int8, on the CPU | under 1 GB | Leaves the GPU to the chat model |
| Speaking | Kokoro, on the CPU | under 1 GB | Speed to be measured |

- If one model does both jobs well, only that one is kept.
- 8B models are out for daily use. Gemma 4 E2B (about 4.3 GB by one guide) does not fit in GPU memory, so it is no longer a first candidate.
- One chat model is loaded at a time, with a short context (about 4–8K tokens) to save memory.
- **Weak points of small models:** long multi-step tasks, large codebases, exact facts, and possibly Taglish. Optional cloud AI covers these when the owner turns it on.
- Local image generation is experimental at best on 4 GB. **Local video generation is not realistic.** Editing, subtitles and transcription are.

### Benchmark log

Same prompt each time: explain photosynthesis in Taglish, in 5 sentences.

| Date | Model | Speed | Result |
|---|---|---|---|
| 30 Dec 2026 | `qwen3.5:2b-q4_K_M`, thinking on | 55.5 tokens/s; first load 72 s | **Rejected for chat.** Invented Tagalog words and looped; stopped at 4,096 total tokens without a final answer |
| 30 Dec 2026 | `Gemma-SEA-LION-v4-4B-VL` | 11.6 tokens/s; load 22 s, prompt 23 s | Natural Taglish, facts correct, one misspelling ("hinainga") |
| 30 Dec 2026 | `qwen3.5:4b`, thinking off | 10.8 tokens/s; load 8 s, prompt 14 s | Understandable but with errors: says plants *sell* oxygen ("ibinebenta"). The owner's first preference |

Open: the owner's final choice of chat model, the GPU/CPU split, and speed once a model is already loaded.

Lesson for the backend: thinking is off for ordinary chat, and replies have a token limit.

### Disk budget: about 15 GB, always leaving 20 GB free

| Use | Budget |
|---|---|
| Ollama and chat models | 9 GB |
| Speech models | 2 GB |
| App, Python, browser for automation | 3 GB |
| Database and logs | 1 GB |
| Backups | On another drive |

The Phase 4 sandbox (WSL2) needs several more GB, so space must be freed or a drive added before then. The model manager refuses a download that would leave less than 20 GB free.

### Upgrades, in order of value

1. Clean the fans and vents, and give the laptop airflow. Then recheck the idle temperature.
2. Add a second SSD. Sources describe a second M.2 slot on the FX506 series, but disagree on details; check the actual laptop before buying.
3. 32 GB RAM, which ASUS lists as the maximum. It helps only if more programs run together; it does not enlarge GPU memory.

### Filipino voice: an open problem

Whisper's multilingual models understand Tagalog. Speaking is harder: Piper lists no Filipino voice, Chatterbox's multilingual model does not list it, and Kokoro does not offer it. A Taglish sentence read by an English voice will sound foreign.

Plan: start with Kokoro for English, then run a listening test with the owner on Taglish. Candidates are Meta's MMS Tagalog voice (believed to be non-commercial; check first), a Windows Filipino voice if one is installed, and an optional cloud voice. The voice engine is replaceable, so this does not block other work.

## 5. System diagram

```mermaid
flowchart TB
  subgraph Clients
    WEB[Web and PWA]
    EXE[Windows EXE, Tauri]
    APK[Android APK, Capacitor]
  end
  TS{{Tailscale, HTTPS}}
  subgraph Laptop[Master laptop]
    TRAY[Tray supervisor: start, stop, restart]
    subgraph Core[Finn Core, FastAPI on localhost]
      AUTH[Login, devices, sessions]
      ROUTER[Router: rule, quick reply, or task]
      ENGINE[Task engine and skill profiles]
      GATE[Permission gate and approvals]
      SKILLS[Skill registry]
      FLOW[Workflows and scheduler]
      MEM[Memory]
      MODELS[Model providers and fallback]
      MON[Monitor and backups]
    end
    VOICE[Voice process: VAD, speech in, speech out]
    OLLAMA[Ollama]
    DB[(SQLite and vectors)]
    FILES[(Allowed folders)]
  end
  CLOUD[Optional cloud AI, off by default]
  WEB --> TS
  APK --> TS
  EXE --> AUTH
  TS --> AUTH
  TRAY --> Core
  AUTH --> ROUTER
  ROUTER --> MODELS
  ROUTER --> ENGINE
  FLOW --> ENGINE
  ENGINE --> MODELS
  ENGINE --> GATE --> SKILLS --> FILES
  ROUTER --> MEM --> DB
  ENGINE --> DB
  MON --> DB
  AUTH <--> VOICE
  MODELS --> OLLAMA
  MODELS -.-> CLOUD
```

Two consequences:

- **"Start server" cannot live only on a web page**, because the page is served by the server. The tray supervisor owns start, stop and restart. Phones show online or offline.
- **Phone browsers allow the microphone only over HTTPS.** Tailscale supplies the certificate, so remote voice needs it even at home.

## 6. Modules

```
backend/finn/
  api/  auth/  chat/  memory/  models/  agents/  skills/
  workflows/  security/  monitor/  backup/
voice/          separate process, so a crash or engine change does not stop chat
web/            React + TypeScript: dashboard, chat, avatar
desktop/        Tauri shell, tray, supervisor
mobile/         Capacitor shell
tests/          docs/
```

- **Models:** one interface (chat, stream, embed, list, health). Ollama first; cloud providers are adapters. Each role (chat, coding, vision, embeddings) has an ordered fallback list. Falling back from local to cloud needs the owner's standing permission.
- **Memory:** Finn *suggests* a memory; it becomes permanent when approved. Text that looks like a password or key is refused. The dashboard can search, edit, delete, export and import.
- **Skills:** a folder with a manifest (id, version, schemas, permissions, risk) and code. MCP tools can be added as skills with the same permission checks.
- **Tasks:** plan → step → check → next. Every step is saved, so a restart resumes or fails cleanly. Limits on steps, time and retries prevent endless loops.
- **Avatar:** a layered 2.5D Finn drawn with WebGL: eyes, brows, mouth, head and ears move separately. Expressions are parameter sets that blend. Mouth shapes follow the speech timing. It needs little GPU memory and works on a phone. AI-generated talking video looks more real, but would compete with the model for VRAM on every sentence.

Database: [`schema.sql`](schema.sql). It loads in SQLite without errors.

## 7. Security

| Risk | Control |
|---|---|
| Someone reaches the server | Listens on localhost only; remote through Tailscale; no router port opened |
| Stolen password or phone | Argon2 password hash, authenticator code, each new device approved, sessions can be revoked, login rate limit |
| Finn does something harmful | Risk level per skill. High-risk actions wait for approval tied to the exact action; if the action changes, approval is void |
| A web page or document tells Finn what to do | Outside text is treated as data. It cannot grant permissions, and the approval gate still applies |
| File damage | Only folders the owner adds. Paths are resolved before checking. Overwrites keep a copy; deletes go to the Recycle Bin |
| Generated code | Not run directly on Windows. Off until a sandbox is ready in Phase 4 (WSL2 container, started only when needed) |
| Leaked keys | Windows Credential Manager; never in chat, memory, logs or Git |
| Lost laptop or bad update | Encrypted backups to a second drive, with a tested restore. BitLocker or Windows device encryption recommended |

Always needs approval: delete, overwrite, send email or message, purchase, upload private files, install software, change security settings, run destructive commands.

Finn will not promise what is impossible: whoever controls the owner's Windows account controls Finn.

## 8. Roadmap

Each phase ends with something usable and a check on the real laptop.

| Phase | Result | Finished when |
|---|---|---|
| 0. Hardware | Specifications received; model benchmark still to run | The main model is chosen from measured speed |
| 1. Architecture | This document | Owner approves |
| 2. Master server | Login, streaming chat, model manager, memory, monitor, backup, basic web page | Owner chats with Finn offline; a memory survives a restart; a backup restores |
| 3. Finn himself | Personality, voice, avatar with lip sync | A spoken conversation works, including interrupting him |
| 4. Agents | Task engine, first skills (files, documents, web), approvals, sandbox | A multi-step task finishes; an unapproved delete is provably blocked |
| 5. Automation and Studio | Scheduler, workflow editor, image, audio and coding tools | The Research → Report → Approve → Save example runs on schedule |
| 6. Web app | All 15 dashboard sections, dark and light, PWA | Used from a phone browser through Tailscale |
| 7. EXE and APK | Installers built by GitHub Actions | Installed on the owner's laptop and phone, in sync |
| 8–9. Hardening, release | Security, recovery and speed tests; manuals | Test list passes; open issues are written down |

Change from the brief: a **simple web page comes in Phase 2**, since chat cannot be tested without one. Phase 6 completes it.

### Needed from the owner

- Install on the laptop: Ollama, Tailscale (free personal account) and, for remote use, Tailscale on the phone.
- A second drive for backups. A copy on the same SSD does not survive a disk failure.
- The laptop must be on and awake for other devices to reach Finn.
- EXE without a paid signing certificate shows a Windows SmartScreen warning. The APK is installed manually.

## 9. Alternatives considered

| Approach | For | Against |
|---|---|---|
| **A. Own small core with chosen libraries (recommended)** | Fits 16 GB, one identity, everything replaceable | More code to write |
| B. Customise Open WebUI or OpenAgent | Working chat much sooner | Avatar, approvals and devices must be forced into another product; every update can break changes |
| C. Many services in Docker (LangGraph, Letta, ChromaDB, n8n) | Many features on paper | Heavy for this laptop, many logins and backups, hard to repair |
