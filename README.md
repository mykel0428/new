# InfinityLab

Voice studio web app: script na may maraming speaker, voice library (kasama ang 16 na character ng Boxaboos), at mga proyekto. English ang interface. Ang Voice Lab ay may VoxCPM2: online sa Apps Script, o sa sariling computer (`local/`).

- **`index.html`**: ang buong app. Boses ng device ang bumabasa sa mga linya, o ang AI voices kapag may `engine/` sa tabi nito.
- **Home**: i-paste ang script at kusa itong nagiging video. Mga taong Pinoy na may kanya-kanyang ugali ang tauhan. Boses lang ang Boxaboos dito, hindi sila lumalabas sa animation.
- **Script**: `[Sa bahay | John, Tatay]` ang lugar at mga tao sa eksena; `(umiiyak)`, `(pabulong)`, `(pasigaw)` ang damdamin ng boses; `[Sulat: ...]`, `[Garapon: ...]`, `[Resibo: ...]`, `[Orasan: 4:00]`, `[Kalendaryo: Oktubre 7]`, `[Sapatos]`, `[Text: ...]` ang malapitang kuha; `Narrator = John` ang tagapagsalaysay; `[Tanong: ...]` ang tanong sa dulo.
- **Video page**: ginagawang animation ang script: pininturahang tauhan at lugar, damdamin, galaw ng camera at captions. Puwede ring gamitin ang sariling guhit ng bawat tauhan, at nase-save bilang video file. Puwedeng maglagay ng sariling audio sa bawat linya.
- **`apps-script/`**: ang app bilang Google Apps Script web app. Naka-save ang mga proyekto sa Google account ng may-ari.
- **`demo/`**: demo ng boses na ginagawa mismo sa device gamit ang Kokoro-82M (Apache-2.0). Ito rin ang makina ng `engine/`.

## Pag-deploy sa Apps Script

1. Gumawa ng project sa script.google.com at i-paste ang `apps-script/Code.gs`. Iyon lang: ang page ay kinukuha sa repo na ito.
2. Deploy, New deployment, Web app. Execute as: Me. Who has access: Only myself.

Sa bersyong ito, ang Voice Lab ay gumagamit ng libreng online VoxCPM2 ng OpenBMB (`huggingface.co/spaces/openbmb/VoxCPM-Demo`). Ipinapadala roon ang clip at mga salita. Ang mga naka-save na boses ay nasa folder na "InfinityLab Voices" sa Drive ng may-ari.

## Pagbuo ng demo

1. `python3 demo/make_voices.py <voices/ ng kokoro-js 1.2.1> <site>`, saka `python3 demo/build.py <site>`.
2. Ilagay sa `<site>`: `kokoro-q8.part0.bin` hanggang `part5.bin` (npm `kokoro-q8-shards` 1.0.0; sha256 ng pinagsama: `fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478`), `ort.js` (`ort.wasm.bundle.min.mjs`) at `ort-1.31.1.bin` (`ort-wasm-simd-threaded.wasm`) mula sa `onnxruntime-web` 1.31.1, at `phonemizer.js` mula sa `phonemizer` 1.2.1.

Para sa app, ilagay ang parehong mga file (`engine.js`, `voices.bin`, `ort.js`, `ort-1.31.1.bin`, `phonemizer.js`, `kokoro-q8.part*.bin`) sa `engine/`. Wala pa ito sa bersyong Apps Script.

## Mga recording

Ang mga sample ng Boxaboos ay nasa `boses/<id>.mp3` at `apps-script/Samples.html`. Hindi sila kasama sa repo dahil public ito. Kapag wala sila, boses ng device ang tutunog.
- **voices/**: isang maikling clip bawat boses, gawa ng VoxCPM2. Ito ang sample at ang batayan ng boses sa Script at Video. Nasa `said.json` ang eksaktong sinabi.
