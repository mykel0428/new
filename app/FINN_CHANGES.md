# What Finn changes from Open Ultron

Finn is a modified version of [Open Ultron](https://github.com/codeWithNitish01/OpenUltron)
by Nitish, commit `fd61f01` (1 January 2027), itself based on OpenJarvis.
Apache License 2.0: see `LICENSE` and `NOTICE`, which are unchanged. The files in
this folder were modified for Finn as listed here.

- Name: everything the owner sees or hears says Finn. Internal names (`ultron`
  package, `ULTRON_*` settings, `~/.openjarvis`) stay, so upstream fixes can be merged.
- Wake word: "Finn", "Hey Finn", "Uy Finn".
- Personality: warm and caring, answers in Taglish.
- Language: a Filipino pack replaces the Hindi one. Hindi words such as "ha", "ka" and
  "ko" clash with Filipino, and "ha" used to count as a yes.
- Voice: `fil-PH-AngeloNeural` without the metallic effect.
- Hearing: the multilingual Whisper `small` model, set to Filipino.
- Two local models: `aisingapore/Gemma-SEA-LION-v4-4B-VL` talks; `qwen3.5:4b`
  (`ULTRON_LOCAL_TOOL_MODEL`) takes requests to act, files and coding, with tools.
  If it isn't there, the chat model answers.
- Setup offers "Local only" first. Cloud AI is a choice, not the default.
- Bug-bounty tools are off unless `ULTRON_ENABLE_BUGBOUNTY=1`.
- Look: Finn's own face (`frontend/public/finn`) instead of the hologram, drawn live from
  one picture by a WebGL shader. The picture itself, `finn.png`, is never committed. The orb stays as a choice.
- Left out: CI workflows, demo media, donation images, the macOS Ollama binary.

Known gap: `src/ultron/languages/fil.json` is a draft until the owner has checked
every phrase. "Sige" deliberately does not approve an action, because it can also
just mean "okay" or "bye".
