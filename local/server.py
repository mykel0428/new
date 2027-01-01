"""InfinityLab sa sariling computer, kasama ang VoxCPM2.

Buksan sa "Start InfinityLab.bat". Ang computer na ito lang ang makakagamit (127.0.0.1).
"""
import io, json, mimetypes, os, pathlib, queue, re, shutil, sys, threading, time, traceback, uuid, wave, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = pathlib.Path(__file__).resolve().parent
WEB = HERE if (HERE / 'index.html').exists() else HERE.parent
VOICES, OUT, TMP = HERE / 'voices', HERE / 'Generated', HERE / 'temp'
PORT = int(os.environ.get('INFINITYLAB_PORT', '8810'))
MODEL = os.environ.get('VOXCPM_MODEL', 'openbmb/VoxCPM2')
WHISPER = os.environ.get('WHISPER_MODEL', 'openai/whisper-large-v3-turbo')
SIZE = 4_961_000_000  # laki ng VoxCPM2, para sa progress
if sys.stdout is None or sys.stderr is None:  # pythonw: walang window, kaya sa file ang mga mensahe
    sys.stdout = sys.stderr = open(HERE / 'log.txt', 'w', encoding='utf-8', buffering=1)
os.environ.setdefault('TOKENIZERS_PARALLELISM', 'false')
os.environ.setdefault('HF_HUB_DISABLE_TELEMETRY', '1')

state = dict(step='starting', error='', device='', gpu='', got=0, total=SIZE)
jobs, model, asr, caches = queue.Queue(), None, None, {}


def downloaded():
    from huggingface_hub.constants import HF_HUB_CACHE
    d = pathlib.Path(HF_HUB_CACHE) / 'models--openbmb--VoxCPM2'
    n = 0
    for f in d.rglob('*'):
        try:
            n += f.stat().st_size if f.is_file() and not f.is_symlink() else 0
        except OSError:  # nalipat habang binibilang
            pass
    return n


def load():
    """Isang beses lang nilo-load ang modelo, saka nananatili sa memory. Kaya mabilis ang mga susunod."""
    global model
    import torch
    from voxcpm import VoxCPM
    cuda = torch.cuda.is_available()
    if cuda:
        torch.backends.cuda.matmul.allow_tf32 = torch.backends.cudnn.allow_tf32 = True
        torch.backends.cudnn.benchmark = True
    path = MODEL
    if not os.path.isdir(path):
        from huggingface_hub import snapshot_download
        try:
            path = snapshot_download(MODEL, local_files_only=True)
            if not (pathlib.Path(path) / 'model.safetensors').exists() or not (pathlib.Path(path) / 'audiovae.pth').exists():
                raise FileNotFoundError('incomplete')
        except Exception:
            state['step'] = 'downloading'
            path = snapshot_download(MODEL)
    state.update(step='loading', device='cuda' if cuda else 'cpu', gpu=torch.cuda.get_device_name(0) if cuda else '')
    model = VoxCPM(path, zipenhancer_model_path=None, enable_denoiser=False, optimize=False, device=state['device'])
    if cuda:
        model.generate(text='Kumusta.', inference_timesteps=6, max_len=12, retry_badcase=False)  # painit
    state['step'] = 'ready'


def worker():
    """Lahat ng gawain ng modelo ay dito, isa-isa, sa iisang thread."""
    try:
        load()
    except Exception as e:
        traceback.print_exc()
        state.update(step='error', error=f'{type(e).__name__}: {e}'[:400])
    while True:
        fn, box = jobs.get()
        try:
            if model is None:
                raise RuntimeError(state['error'] or 'The voice engine is not ready.')
            fn(box)
        except Exception as e:
            traceback.print_exc()
            text = str(e)
            if 'out of memory' in text.lower():
                import torch
                caches.clear()
                torch.cuda.empty_cache()
                text = 'The graphics card ran out of memory. Close other apps, or use a shorter clip.'
            box.put(('error', text[:400]))
        box.put(('end', None))


class Box(queue.Queue):
    gone = False  # umalis na ang browser, kaya itigil


def split(text, most=220):
    """Maiikling bahagi sa dulo ng pangungusap: mas mabilis ang unang tunog at mas matatag ang boses."""
    parts = []
    for s in re.findall(r'[^.!?…\n]+[.!?…]*["”’\')]*', text):
        s = s.strip()
        while len(s) > most:
            cut = max(s.rfind(c, 40, most) for c in ',; ')
            cut = cut + 1 if cut > 0 else most
            parts.append(s[:cut].strip())
            s = s[cut:].strip()
        if not re.search(r'\w', s):
            continue
        if parts and len(parts[-1]) + len(s) < 90:
            parts[-1] += ' ' + s
        else:
            parts.append(s)
    return parts


PAUSE = re.compile(r'[\[(<{][^\])>}\n]*\b(?:pause|silence|break)\b[^\])>}\n]*[\])>}]|^[ \t]*(?:(?:very|extra)[ \t]+)?(?:(?:long|short|medium)[ \t]+)?pause[ \t.…]*$', re.I | re.M)


def plain(text):
    return re.sub(r'\s+', ' ', re.sub(r'\[[^\]]*\]', ' ', PAUSE.sub(' ', text))).strip()


def pieces(text):
    """Salita o bilang ng segundo. Ang [long pause] ay katahimikan, hindi binabasa."""
    out, at = [], 0
    for m in PAUSE.finditer(text):
        out += split(plain(text[at:m.start()]))
        t, n = m[0].lower(), re.search(r'(\d+(?:\.\d+)?)\s*(ms)?', m[0], re.I)
        out.append(min(10, max(.1, float(n[1]) / (1000 if n[2] else 1))) if n else 2.5 if 'very' in t or 'extra' in t else 1.5 if 'long' in t else .4 if 'short' in t else .8)
        at = m.end()
    return out + split(plain(text[at:]))


def prompt(wav, mode, said):
    """Ang pagbasa ng reference ay itinatabi, kaya isang beses lang ginagawa bawat boses."""
    key = (str(wav), os.path.getmtime(wav), mode, said if mode == 'ultimate' else '')
    if key not in caches:
        while len(caches) > 24:
            caches.pop(next(iter(caches)))
        same = dict(prompt_wav_path=str(wav), prompt_text=said) if mode == 'ultimate' else {}
        caches[key] = model.tts_model.build_prompt_cache(reference_wav_path=str(wav), **same)
    return caches[key]


def pcm(a):
    import numpy as np
    return (np.clip(a, -1, 1) * 32767).astype('<i2').tobytes()


def speak(req):
    text, mode, style = plain(req['text']), req['mode'], re.sub(r'[()\s]+', ' ', req.get('style') or '').strip()
    steps, live, seed = req['steps'], req['live'], req.get('seed')

    def run(box):
        import numpy as np, torch
        torch.manual_seed(int(seed) if seed is not None else int(time.time() * 1000) % 2**31)
        t, rate, got = time.time(), model.tts_model.sample_rate, []
        cache = prompt(req['wav'], mode, req['said']) if req.get('wav') else None
        box.put(('rate', rate))
        for part in pieces(req['text']):
            if not isinstance(part, str):
                gap = np.zeros(int(rate * part), 'float32')
                got.append(gap)
                box.put(('pcm', pcm(gap)))
                continue
            say = f'({style}){part}' if style and mode != 'ultimate' else part
            args = dict(target_text=say, prompt_cache=cache, inference_timesteps=steps, cfg_value=2.0,
                        max_len=int(40 + len(part) * 1.6))
            if live:
                stream = model.tts_model.generate_with_prompt_cache_streaming(**args)
                try:
                    for w, _, _ in stream:
                        if box.gone:
                            return
                        a = w.squeeze(0).float().cpu().numpy()
                        got.append(a)
                        box.put(('pcm', pcm(a)))
                finally:
                    stream.close()
            else:
                if box.gone:
                    return
                w = model.tts_model.generate_with_prompt_cache(retry_badcase=True, retry_badcase_max_times=2, **args)[0]
                a = w.squeeze(0).float().cpu().numpy()
                got.append(a)
                box.put(('pcm', pcm(a)))
            gap = np.zeros(int(rate * .12), 'float32')
            got.append(gap)
            box.put(('pcm', pcm(gap)))
        if req.get('keep') and got:
            OUT.mkdir(exist_ok=True)
            name = re.sub(r'[^\w -]', '', f"{req.get('name') or 'voice'} {text[:36]}").strip()
            write(OUT / f"{time.strftime('%Y-%m-%d %H%M%S')} {name}.wav", b''.join(map(pcm, got)), rate)
        print(f'{mode} {len(text)} letters, {sum(map(len, got)) / rate:.1f}s of speech in {time.time() - t:.1f}s', flush=True)
    return run


def write(path, data, rate):
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(data)


def transcribe(path):
    """Whisper sa CPU, para hindi umagaw ng memory sa graphics card."""
    def run(box):
        global asr
        import librosa, torch
        from transformers import WhisperForConditionalGeneration, WhisperProcessor
        if asr is None:
            asr = WhisperProcessor.from_pretrained(WHISPER), WhisperForConditionalGeneration.from_pretrained(WHISPER, dtype=torch.float32)
        p, m = asr
        y, _ = librosa.load(str(path), sr=16000, mono=True)
        x = p(y, sampling_rate=16000, return_tensors='pt')
        with torch.inference_mode():
            ids = m.generate(x.input_features, max_new_tokens=200)
        box.put(('json', {'text': p.batch_decode(ids, skip_special_tokens=True)[0].strip()}))
    return run


ID = re.compile(r'[\w-]{1,40}$')


def voices():
    found = []
    for f in sorted(VOICES.glob('*/voice.json')):
        try:
            v = json.loads(f.read_text('utf-8'))
            if (f.parent / 'clip.wav').exists():
                found.append({**v, 'id': f.parent.name})
        except Exception:
            traceback.print_exc()
    return sorted(found, key=lambda v: -v.get('at', 0))


def folder(i):
    if not ID.match(i or '') or not (VOICES / i / 'voice.json').exists():
        raise ValueError('That voice was not found.')
    return VOICES / i


def clip(i):
    f = TMP / f'{i}.wav'
    if not ID.match(i or '') or not f.exists():
        raise ValueError('Choose the audio again.')
    return f


def words(s, n):
    return re.sub(r'[<>&"\'`\\]', '', str(s or '')).strip()[:n]


class Web(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *a):
        pass

    def allowed(self):
        """Ang page lang mismo ang pinapayagan, hindi ang ibang website."""
        host, origin = self.headers.get('Host', ''), self.headers.get('Origin')
        good = {f'127.0.0.1:{PORT}', f'localhost:{PORT}'}
        return host in good and (not origin or origin.split('://')[-1] in good)

    def send(self, data, kind='application/json', code=200):
        if not isinstance(data, bytes):
            data = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if not self.allowed():
            return self.send({'error': 'Not allowed.'}, code=403)
        path = self.path.split('?')[0].split('#')[0]
        if path == '/api/status':
            if state['step'] == 'downloading':
                state['got'] = downloaded()
            return self.send({'app': 'InfinityLab', **state, 'waiting': jobs.qsize()})
        if path == '/api/voices':
            return self.send(voices())
        m = re.match(r'/(api/voices/([\w-]+)/clip\.wav|index\.html|(?:boses|voices)/[\w-]+\.mp3|engine/[\w./-]+)?$', path)
        f = m and ((VOICES / m[2] / 'clip.wav') if m[2] else WEB / (m[1] or 'index.html'))
        if not f or '..' in path or not f.is_file():
            return self.send({'error': 'Not found.'}, code=404)
        self.send(f.read_bytes(), mimetypes.guess_type(f.name)[0] or 'application/octet-stream')

    def do_POST(self):
        n = int(self.headers.get('Content-Length') or 0)
        if not self.allowed() or self.headers.get('X-InfinityLab') != '1' or n > 60_000_000:
            self.close_connection = True
            return self.send({'error': 'Not allowed.'}, code=403)
        body = self.rfile.read(n)
        try:
            if self.path == '/api/clip':
                wave.open(io.BytesIO(body)).close()
                TMP.mkdir(exist_ok=True)
                i = uuid.uuid4().hex[:12]
                (TMP / f'{i}.wav').write_bytes(body)
                return self.send({'clip': i})
            q = json.loads(body or b'{}')
            getattr(self, 'do_' + self.path.removeprefix('/api/').replace('/', '_') + '_api', self.missing)(q)
        except (BrokenPipeError, ConnectionError):
            self.close_connection = True
        except Exception as e:
            if not isinstance(e, ValueError):
                traceback.print_exc()
            self.send({'error': str(e)[:400]}, code=400)

    def missing(self, q):
        self.send({'error': 'Not found.'}, code=404)

    def do_generate_api(self, q):
        text = str(q.get('text') or '').strip()
        if not re.search(r'\w', plain(text)):
            raise ValueError('Write what the voice should say.')
        r = dict(text=text[:5000], steps=max(4, min(30, int(q.get('steps') or 10))), live=bool(q.get('live')), keep=bool(q.get('keep')),
                 style=q.get('style'), seed=q.get('seed'), mode='design', said='', name=words(q.get('name'), 40))
        if q.get('voice'):
            lib = json.loads((WEB / 'voices' / 'said.json').read_text('utf-8'))
            if q['voice'] in lib:
                wav, v = WEB / 'voices' / f"{q['voice']}.mp3", dict(name=q['voice'], mode='ultimate', said=lib[q['voice']])
            else:
                d = folder(q['voice'])
                wav, v = d / 'clip.wav', json.loads((d / 'voice.json').read_text('utf-8'))
            r.update(wav=wav, mode=v['mode'], said=v.get('said', ''), style=q.get('style') or v.get('style'), name=v['name'])
        elif q.get('mode') in ('ultimate', 'clone'):
            r.update(wav=clip(q.get('clip')), mode=q['mode'], said=str(q.get('said') or '').strip()[:1000])
        if r['mode'] == 'ultimate' and not r['said']:
            raise ValueError('Ultimate cloning needs the words spoken in the clip.')
        if r['mode'] == 'ultimate' and r['said'][-1] not in '.!?…':
            r['said'] += '.'
        if r['mode'] == 'ultimate':
            r['said'] += ' '
        self.stream(speak(r))

    def stream(self, job):
        box = Box()
        jobs.put((job, box))
        kind, x = box.get()
        if kind != 'rate':
            return self.send({'error': x or 'Nothing was made.'}, code=500)
        self.send_response(200)
        self.send_header('Content-Type', 'application/octet-stream')
        self.send_header('X-Rate', str(x))
        self.send_header('Transfer-Encoding', 'chunked')
        self.end_headers()
        try:
            while True:
                kind, x = box.get()
                if kind == 'pcm' and x:
                    self.wfile.write(b'%x\r\n' % len(x) + x + b'\r\n')
                    self.wfile.flush()
                elif kind == 'error':  # putulin ang koneksyon para malaman ng page na hindi ito tapos
                    self.close_connection = True
                    return
                elif kind == 'end':
                    self.wfile.write(b'0\r\n\r\n')
                    return
        except OSError:
            box.gone = self.close_connection = True

    def do_transcribe_api(self, q):
        box = Box()
        jobs.put((transcribe(clip(q.get('clip'))), box))
        kind, x = box.get()
        self.send(x if kind == 'json' else {'error': x}, code=200 if kind == 'json' else 500)

    def do_voices_save_api(self, q):
        name, mode = words(q.get('name'), 40), q.get('mode') if q.get('mode') in ('ultimate', 'clone') else 'clone'
        if not name:
            raise ValueError('Give the voice a name.')
        if not q.get('allowed'):
            raise ValueError('Confirm that you may use this voice.')
        src, said = clip(q.get('clip')), str(q.get('said') or '').strip()[:1000]
        if mode == 'ultimate' and not said:
            raise ValueError('Ultimate cloning needs the words spoken in the clip.')
        i = 'my-' + uuid.uuid4().hex[:8]
        (VOICES / i).mkdir(parents=True)
        shutil.copyfile(src, VOICES / i / 'clip.wav')
        self.put(i, dict(name=name, mode=mode, said=said, style=words(q.get('style'), 300), at=time.time()))
        self.assign(i, q.get('for'))
        self.send({'id': i})

    def put(self, i, v):
        (VOICES / i / 'voice.json').write_text(json.dumps(v, ensure_ascii=False, indent=1), 'utf-8')

    def assign(self, i, who):
        """Isang boses lang bawat karakter."""
        who = who if re.match(r'bx-[a-z]+$', who or '') else ''
        for v in voices():
            j = v.pop('id')
            new = who if j == i else ('' if who and v.get('for') == who else v.get('for', ''))
            if v.get('for', '') != new:
                self.put(j, {**v, 'for': new})

    def do_voices_assign_api(self, q):
        folder(q.get('id'))
        self.assign(q['id'], q.get('for'))
        self.send({'ok': True})

    def do_voices_remove_api(self, q):
        """Inililipat lang sa "Removed voices", hindi binubura."""
        d, old = folder(q.get('id')), HERE / 'Removed voices'
        old.mkdir(exist_ok=True)
        shutil.move(str(d), str(old / d.name))
        self.send({'ok': True})

    def do_voices_restore_api(self, q):
        i = q.get('id') or ''
        if not ID.match(i) or not (HERE / 'Removed voices' / i).is_dir():
            raise ValueError('That voice was not found.')
        shutil.move(str(HERE / 'Removed voices' / i), str(VOICES / i))
        self.send({'ok': True})

    def do_open_api(self, q):
        OUT.mkdir(exist_ok=True)
        if hasattr(os, 'startfile'):
            os.startfile(OUT)
        self.send({'folder': str(OUT)})

    def do_quit_api(self, q):
        self.send({'ok': True})
        threading.Timer(.4, lambda: os._exit(0)).start()


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = os.name != 'nt'  # sa Windows, dalawang app ang puwedeng magsabay kapag True


if __name__ == '__main__':
    url = f'http://127.0.0.1:{PORT}/'
    VOICES.mkdir(exist_ok=True)
    try:
        srv = Server(('127.0.0.1', PORT), Web)
    except OSError:  # bukas na ang InfinityLab
        webbrowser.open(url)
        sys.exit()
    if '--no-browser' not in sys.argv:
        threading.Timer(.6, lambda: webbrowser.open(url + '#lab')).start()
    threading.Thread(target=worker, daemon=True).start()
    print('InfinityLab:', url, flush=True)
    srv.serve_forever()
