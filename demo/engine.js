/* Makina ng boses ng InfinityLab: Kokoro-82M (Apache-2.0), tumatakbo mismo sa device. Module worker ito.
   Papasok:  {type:'load', base, vocab}            o {type:'say', id, text, voice, pitch, speed, uk}
   Lalabas:  {type:'progress', got, total}, {type:'ready'}, {type:'part', id, wav, seconds, last}, {type:'error', id, message} */
import * as ort from './ort.js';
import { phonemize } from './phonemizer.js';

const PARTS = 6, MODEL_BYTES = 92361116, WASM_BYTES = 14848852, ROWS = 256, RATE = 24000;
let session, voices, vocab, cancelled = 0;

/* Isang beses lang ida-download; naka-save sa browser pagkatapos. */
const db = () => new Promise((ok, no) => { const r = indexedDB.open('infinitylab-boses', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = (d, mode, f) => new Promise((ok, no) => { const r = f(d.transaction('files', mode).objectStore('files')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

async function file(name, size, d, tick) {
  if (d) try { const hit = await tx(d, 'readonly', s => s.get(name)); if (hit && (!size || hit.byteLength === size)) { tick(hit.byteLength); return new Uint8Array(hit); } } catch {}
  const res = await fetch(name);
  if (!res.ok) throw Error('Could not download ' + name + ' (' + res.status + ')');
  const chunks = []; let n = 0;
  for (const r = res.body.getReader(); ;) { const { done, value } = await r.read(); if (done) break; chunks.push(value); n += value.length; tick(value.length); }
  const out = new Uint8Array(n); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
  if (size && n !== size) throw Error('Incomplete download of ' + name);
  if (d) try { await tx(d, 'readwrite', s => s.put(out.buffer, name)); } catch {}
  return out;
}

async function load(m) {
  vocab = m.vocab;
  let d; try { d = await db(); } catch {}
  const total = MODEL_BYTES + WASM_BYTES; let got = 0;
  const tick = n => { got += n; postMessage({ type: 'progress', got, total }); };
  voices = new Float32Array((await file(m.base + 'voices.bin', 0, null, () => {})).buffer);
  ort.env.wasm.wasmBinary = (await file(m.base + 'ort-1.31.1.bin', WASM_BYTES, d, tick)).buffer;
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  const model = new Uint8Array(MODEL_BYTES); let o = 0;
  for (let i = 0; i < PARTS; i++) { const p = await file(m.base + `kokoro-q8.part${i}.bin`, i < 5 ? 17825792 : 3232156, d, tick); model.set(p, o); o += p.length; }
  session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
  postMessage({ type: 'ready' });
}

/* Teksto -> phoneme. Hiwalay ang bantas para manatili ang hinto at tono. */
const PUNCT = /(\s*[;:,.!?¡¿—…"“”()]+\s*)+/g;
async function toPhonemes(text, uk) {
  text = text.replace(/[‘’]/g, "'").replace(/\[[^\]]*\]/g, ' ').replace(/\bDr\.(?= [A-Z])/g, 'Doctor').replace(/\bMr\.(?= [A-Z])/g, 'Mister').replace(/\bMrs\.(?= [A-Z])/g, 'Missus').replace(/(?<=\d),(?=\d)/g, '').replace(/\s+/g, ' ').trim();
  const out = []; let at = 0;
  const words = async t => { if (/[\p{L}\p{N}]/u.test(t)) out.push((await phonemize(t, uk ? 'en' : 'en-us')).join(' ')); else out.push(t); };
  for (const x of text.matchAll(PUNCT)) { if (at < x.index) await words(text.slice(at, x.index)); out.push(x[0].replace(/"/g, '”')); at = x.index + x[0].length; }
  if (at < text.length) await words(text.slice(at));
  let p = out.join('').replace(/ʲ/g, 'j').replace(/r/g, 'ɹ').replace(/x/g, 'k').replace(/ɬ/g, 'l').replace(/ z(?=[;:,.!?—…” ]|$)/g, 'z');
  if (!uk) p = p.replace(/(?<=nˈaɪn)ti(?!ː)/g, 'di');
  return [...p.trim()].filter(c => c in vocab);
}

/* Maiikling hati para mabilis lumabas ang unang tunog at kumasya sa ROWS. */
function split(text) {
  const out = [];
  for (const s of text.match(/[^.!?…\n]+[.!?…]*["”']?/g) || []) {
    let rest = s.trim();
    while (rest.length > 160) { let k = Math.max(rest.lastIndexOf(', ', 160) + 1, 0); if (k < 40) k = rest.lastIndexOf(' ', 160); if (k < 1) k = 160; out.push(rest.slice(0, k).trim()); rest = rest.slice(k).trim(); }
    if (/[\p{L}\p{N}]/u.test(rest)) out.push(rest);
  }
  return out;
}

function wav(f, rate) {
  const b = new ArrayBuffer(44 + f.length * 2), v = new DataView(b), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + f.length * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, f.length * 2, true);
  for (let i = 0; i < f.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, f[i])) * 32767, true);
  return b;
}

async function say(m) {
  const parts = split(m.text);
  for (let i = 0; i < parts.length; i++) {
    if (m.id <= cancelled) return;
    const t = (await toPhonemes(parts[i], m.uk)).slice(0, ROWS - 2), at = (m.voice * ROWS + Math.max(0, t.length)) * 256;
    const r = await session.run({
      input_ids: new ort.Tensor('int64', BigInt64Array.from([0, ...t.map(c => vocab[c]), 0], BigInt), [1, t.length + 2]),
      style: new ort.Tensor('float32', voices.slice(at, at + 256), [1, 256]),
      // Tumataas ang tono kapag pinabilis ang playback, kaya binabagalan muna ang modelo nang kasinlaki.
      speed: new ort.Tensor('float32', [m.speed / m.pitch], [1]),
    });
    if (m.id <= cancelled) return;
    const f = Object.values(r)[0].data, rate = Math.round(RATE * m.pitch), w = wav(f, rate);
    postMessage({ type: 'part', id: m.id, wav: w, seconds: f.length / rate, last: i === parts.length - 1 }, [w]);
  }
}

let queue = Promise.resolve();
onmessage = ({ data: m }) => {
  if (m.type === 'cancel') { cancelled = m.id; return; }
  queue = queue.then(() => (m.type === 'load' ? load(m) : say(m))).catch(e => postMessage({ type: 'error', id: m.id, message: String(e && e.message || e) }));
};
