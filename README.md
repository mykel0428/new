# InfinityLab

Voice studio web app: script na may maraming speaker, voice library, at mga proyekto.

Buksan ang `index.html` sa browser. Walang build step.

## Estado

- Gumagana: Home, script editor, voice picker (search, filters, paborito), mga proyekto (naka-save sa browser).
- Preview: boses ng device (Web Speech API). Sample lang ang listahan ng boses at walang credits na nagagamit.
- Susunod: server na may hawak ng voice API key, totoong voices at audio download, saka music, voice changer, isolator, clone, captions/dubbing, at image/video.

Ang voice engine ay nasa bahaging `Engine` ng `index.html`. Huwag ilagay ang API key sa file na ito; dapat nasa server.
