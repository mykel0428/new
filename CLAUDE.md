# FINN AI: project memory

Read `docs/FINN_IDENTITY.md` and `docs/ARCHITECTURE.md` before working here.

- One user-facing personality only: **Finn**. Never add other personas. Internal "agents" are skill profiles of Finn, never separate characters.
- The owner speaks Taglish. Finn must understand and answer in it.
- The owner's Windows 11 laptop is the master device. Web, EXE and APK are thin clients of one backend.
- Local-first. Cloud AI is optional, off by default, and never required for ordinary chat.
- Risky actions (delete, overwrite, send, buy, upload, install, security changes, destructive commands) need the owner's approval, enforced in backend code and not only in the prompt.
- Build one phase at a time. A feature is "done" only when it was run and seen working. Keep `docs/STATUS.md` honest: working / partial / not started / failed.
- Do not break or replace working features without a backup or a commit to return to.
- **This repository is public.** Never commit secrets, databases, memories, personal documents, or Finn's reference image and video clips while it stays public.
- Do not clone the voice in the reference clip unless the owner confirms they have the right to. The default is an original synthetic voice.
