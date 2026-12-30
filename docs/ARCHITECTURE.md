# FINN AI: architecture proposal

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

Known: ASUS TUF, Windows 11, Intel Core i5, 16 GB RAM, 512 GB SSD. **Unknown: exact model, i5 generation, GPU and VRAM, free disk space, internet speed.**

VRAM decides the most. This is planning guidance, to be replaced by a benchmark on the laptop:

| GPU memory | Main model | What to expect |
|---|---|---|
| None usable | ~2B | Short chat works, slowly. Voice will feel delayed |
| 4 GB | ~2–4B | Good chat, simple tools. Speech recognition runs on the CPU |
| 6 GB | ~4B, e.g. Qwen3.5 4B | Best fit for the first release; about 2 GB left for context |
| 8 GB | ~8B | Better reasoning and code; longer context still costs memory |

- **First test: Qwen3.5 4B against Gemma 4 E2B**, on the owner's own Taglish questions and tool tasks. Third-party guides put Qwen3.5 4B at about 3.4 GB with tool use and images. Gemma 3 4B, suggested earlier, is an older generation. Sizes must be confirmed on the Ollama page before download.
- **One large model in memory at a time.** Chat and local image generation will take turns.
- **Weak points of small models:** long multi-step tasks, large codebases, exact facts. Optional cloud AI covers these when the owner turns it on.
- **Local video generation is not realistic** on this class of laptop. Editing, subtitles and transcription are.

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
| 0. Hardware | Audit script reports CPU, GPU, VRAM, disk; model benchmark | The main model is chosen from measured speed |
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
