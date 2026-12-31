# InfinityLab

Voice studio web app: script na may maraming speaker, voice library (kasama ang 16 na character ng Boxaboos), at mga proyekto.

## Dalawang paraan ng pagbukas

- **Google Apps Script (`apps-script/`)**: may server, kaya tunay na boses ng ElevenLabs ang bumabasa sa mga linya ng Boxaboos. Naka-save ang mga proyekto sa Google account ng may-ari.
- **`index.html` lang**: preview gamit ang boses ng device. Walang credits na nagagamit.

Iisa ang page ng dalawa. Baguhin ang `index.html`, saka patakbuhin ang `python3 build.py` para magawa ang `apps-script/Index.html`.

## Pag-deploy sa Apps Script

1. Gumawa ng project sa script.google.com at ilagay ang `Code.gs`, `Index.html`, at `appsscript.json` (o i-import ang `infinitylab.json` sa Drive API).
2. Deploy, New deployment, Web app. Execute as: Me. Who has access: **Only myself**. Credits mo ang gagamitin ng sinumang makakabukas.
3. Buksan ang web app at ilagay ang ElevenLabs API key sa Home. Sa Script Properties lang ito nase-save.

## Mga recording

Ang mga sample ng Boxaboos ay nasa `boses/<id>.mp3` at `apps-script/Samples.html`. Hindi sila kasama sa repo dahil public ito. Kapag wala sila, boses ng device ang tutunog.

Huwag ilagay ang API key sa alinmang file dito.
