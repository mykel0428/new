"""Inilalagay ang voices.json, lines.json at vocab.json sa demo page.

python3 build.py <folder na may voices.json> ; lalabas ang index.html sa folder na iyon.
"""
import json, pathlib, shutil, sys
here, out = pathlib.Path(__file__).parent, pathlib.Path(sys.argv[1])
s = (here / 'index.html').read_text()
for key, src in dict(VOICES=out / 'voices.json', LINES=here / 'lines.json', VOCAB=here / 'vocab.json').items():
    data, mark = json.dumps(json.loads(src.read_text()), ensure_ascii=False).replace('<', '\\u003c'), f'/*{key}*/'
    at = s.index(mark)
    s = s[:at] + data + s[at + len(mark) + 2:]
(out / 'index.html').write_text(s)
shutil.copy(here / 'engine.js', out)
