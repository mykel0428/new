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
- Local model: `aisingapore/Gemma-SEA-LION-v4-4B-VL`, context 4096.
- Setup offers "Local only" first. Cloud AI is a choice, not the default.
- Bug-bounty tools are off unless `ULTRON_ENABLE_BUGBOUNTY=1`.
- Look: blue instead of red.
- Left out: CI workflows, demo media, donation images, the macOS Ollama binary.

Known gap: `src/ultron/languages/fil.json` is a draft until the owner has checked
every phrase. "Sige" deliberately does not approve an action, because it can also
just mean "okay" or "bye".
