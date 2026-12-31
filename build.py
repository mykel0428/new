"""Gumagawa ng Apps Script project mula sa index.html (at boses/ kung mayroon).

python3 build.py [folder ng mga mp3]
Lalabas ang apps-script/Index.html, Samples.html at infinitylab.json (para sa Drive import).
"""
import base64, json, pathlib, re, sys
root = pathlib.Path(__file__).parent
out = root / 'apps-script'
clips = sorted(pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else root / 'boses').glob('*.mp3'))
# Ang Code.gs ang naglalagay ng title at viewport sa Apps Script.
index = re.sub(r'<meta [^>]*>\n?|<title>.*?</title>\n?', '', (root / 'index.html').read_text())
samples = '<script>window.SAMPLES=' + json.dumps({p.stem: base64.b64encode(p.read_bytes()).decode() for p in clips}, indent=0) + '</script>'
(out / 'Index.html').write_text(index)
(out / 'Samples.html').write_text(samples)
files = [('Code', 'server_js', (out / 'Code.gs').read_text()), ('Index', 'html', index), ('Samples', 'html', samples),
         ('appsscript', 'json', (out / 'appsscript.json').read_text())]
(out / 'infinitylab.json').write_text(json.dumps({'files': [{'name': n, 'type': t, 'source': s} for n, t, s in files]}))
print(len(clips), 'recording')
