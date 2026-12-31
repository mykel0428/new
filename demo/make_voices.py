"""Gumagawa ng mga sariling boses mula sa mga libreng boses ng Kokoro (Apache-2.0).

python3 make_voices.py <folder ng voices/*.bin ng kokoro-js> <output folder>
Bawat boses ay halo ng ilang Kokoro voice. Ang pitch ay inilalapat sa pag-play.
"""
import array, json, pathlib, sys
src, out = map(pathlib.Path, sys.argv[1:3])
ROWS = 256  # sapat sa 254 na phoneme bawat hati
VOICES = [  # id, pangalan, halo, pitch, bilis
    ('bx-mykie', 'Mykie', {'am_puck': .5, 'af_heart': .5}, 1.35, 1.0),
    ('bx-leia', 'Leia', {'af_heart': 1}, 1.45, 1.0),
    ('bx-hoof', 'Professor Hoof', {'bm_george': .7, 'bm_fable': .3}, 1.12, .9),
    ('bx-iggy', 'Iggy', {'af_bella': .8, 'am_puck': .2}, 1.5, 1.1),
    ('bx-aralie', 'Aralie', {'af_heart': .6, 'af_bella': .4}, 1.5, .95),
    ('bx-lou', 'Lou', {'af_sarah': .7, 'af_heart': .3}, 1.45, 1.05),
    ('bx-jero', 'Jero', {'am_michael': .75, 'af_heart': .25}, 1.35, .95),
    ('bx-karlo', 'Karlo', {'am_fenrir': .8, 'am_michael': .2}, 1.09, .95),
    ('bx-riza', 'Riza', {'af_aoede': .5, 'af_heart': .5}, 1.38, 1.0),
    ('bx-clippy', 'Clippy', {'bm_fable': .4, 'af_kore': .6}, 1.45, 1.05),
    ('bx-gili', 'Gili', {'bf_emma': .5, 'af_heart': .5}, 1.5, 1.0),
    ('bx-zippy', 'Zippy', {'am_fenrir': .4, 'am_puck': .35, 'af_bella': .25}, 1.4, 1.12),
    ('bx-meryll', 'Meryll', {'af_kore': .4, 'af_heart': .6}, 1.48, .97),
    ('bx-meli', 'Meli', {'bf_emma': .6, 'af_bella': .4}, 1.48, 1.05),
    ('bx-zumi', 'Zumi', {'am_michael': .7, 'am_onyx': .3}, .95, .88),
    ('bx-prilly', 'Prilly', {'af_bella': .8, 'bf_emma': .2}, 1.5, 1.1),
    ('june', 'June', {'af_heart': 1}, 1.0, 1.0),
    ('walt', 'Walt', {'am_onyx': .5, 'bm_lewis': .5}, .9, .88),
    ('nova', 'Nova', {'af_nova': .6, 'af_kore': .4}, 1.0, 1.0),
    ('finch', 'Finch', {'am_puck': 1}, 1.2, 1.12),
    ('harlan', 'Harlan', {'am_michael': .6, 'bm_george': .4}, .95, .95),
    ('posy', 'Posy', {'af_bella': 1}, 1.42, 1.08),
]
def load(name):
    a = array.array('f'); a.frombytes((src / f'{name}.bin').read_bytes()); return a[:ROWS * 256]
cache, data, meta = {}, array.array('f'), []
for vid, name, mix, pitch, speed in VOICES:
    assert abs(sum(mix.values()) - 1) < 1e-9, vid
    parts = [(w, cache.setdefault(k, load(k))) for k, w in mix.items()]
    data.extend(sum(w * p[i] for w, p in parts) for i in range(ROWS * 256))
    meta.append(dict(id=vid, name=name, pitch=pitch, speed=speed, uk='bm_' in str(mix) or 'bf_emma' in mix and mix['bf_emma'] > .5))
(out / 'voices.bin').write_bytes(data.tobytes())
(out / 'voices.json').write_text(json.dumps(meta))
