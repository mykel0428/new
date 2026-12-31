/**
 * InfinityLab server. Ito lang ang nakakakita ng ElevenLabs API key.
 * Mahalaga: i-deploy na "Only myself" ang access. Ang sinumang makabukas
 * ng web app ay makakagamit ng credits mo.
 */
const API = 'https://api.elevenlabs.io/v1';
const MODEL = 'eleven_v4';
const MAX_TEXT = 3000;
const KEY_NAME = 'ELEVENLABS_API_KEY';
const CHUNK = 8000;        // 9 KB ang limit ng bawat property
const CACHE_CHUNK = 90000; // 100 KB ang limit ng bawat cache entry

function doGet() {
  const boot = { state: readState_(), key: !!key_() };
  // Hindi puwedeng maisara ng laman ng script ng user ang <script> tag.
  const json = JSON.stringify(boot).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  let samples = '';
  try { samples = HtmlService.createHtmlOutputFromFile('Samples').getContent(); } catch (e) { /* opsyonal ang Samples.html */ }
  const page = HtmlService.createHtmlOutputFromFile('Index').getContent();
  const html = page.replace('<head>', () => '<head><script>window.BOOT=' + json + '</script>' + samples);
  return HtmlService.createHtmlOutput(html)
    .setTitle('InfinityLab')
    .addMetaTag('viewport', 'width=device-width,initial-scale=1');
}

/* API key */
function key_() { return PropertiesService.getScriptProperties().getProperty(KEY_NAME); }

function saveKey(key) {
  key = String(key || '').trim();
  const store = PropertiesService.getScriptProperties();
  if (!key) { store.deleteProperty(KEY_NAME); return { key: false }; }
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(key)) return { error: 'Hindi mukhang API key iyan. Kopyahin ulit nang buo.' };
  // Mali lang ang key kapag 401 na walang kinalaman sa kulang na permission.
  const res = call_('/user/subscription', key);
  if (res.getResponseCode() === 401 && !/missing_permissions/.test(res.getContentText())) return { error: 'Hindi tinanggap ng ElevenLabs ang key na iyan.' };
  store.setProperty(KEY_NAME, key);
  return { key: true, left: left_(res) };
}

function credits() {
  const key = key_();
  return { left: key ? left_(call_('/user/subscription', key)) : null };
}

function left_(res) {
  if (res.getResponseCode() !== 200) return null;
  const s = JSON.parse(res.getContentText());
  return s.character_limit - s.character_count;
}

function call_(path, key, body) {
  const o = { headers: { 'xi-api-key': key }, muteHttpExceptions: true };
  if (body) { o.method = 'post'; o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
  return UrlFetchApp.fetch(API + path, o);
}

/* Text to speech. Ibinabalik ang MP3 bilang base64. */
function tts(voiceId, text) {
  text = String(text || '').trim();
  if (!/^[A-Za-z0-9]{10,40}$/.test(voiceId)) return { error: 'Mali ang voice ID.' };
  if (!text) return { error: 'Walang teksto ang linyang ito.' };
  if (text.length > MAX_TEXT) return { error: 'Hanggang ' + MAX_TEXT + ' character lang ang bawat linya. Hatiin muna ito.' };
  const key = key_();
  if (!key) return { error: 'Ilagay muna ang ElevenLabs API key sa Home.', code: 'no_key' };

  // Libre ang ulit: naka-cache nang hanggang 6 na oras ang parehong linya.
  const id = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, [MODEL, voiceId, text].join('|'), Utilities.Charset.UTF_8));
  const hit = cacheGet_(id);
  if (hit) return { audio: hit, cached: true };

  let res;
  try {
    res = call_('/text-to-speech/' + voiceId + '?output_format=mp3_44100_128', key, { text: text, model_id: MODEL });
  } catch (e) {
    return { error: 'Hindi maabot ang ElevenLabs. Subukan ulit mamaya.' };
  }
  if (res.getResponseCode() !== 200) return { error: explain_(res) };
  const audio = Utilities.base64Encode(res.getBlob().getBytes());
  cachePut_(id, audio);
  return { audio: audio };
}

function explain_(res) {
  const code = res.getResponseCode();
  let status = '', message = '';
  try {
    const d = JSON.parse(res.getContentText()).detail || {};
    status = String(d.status || d.code || '');
    message = typeof d === 'string' ? d : String(d.message || '');
  } catch (e) { /* hindi JSON ang sagot */ }
  if (/quota/.test(status)) return 'Kulang na ang credits mo sa ElevenLabs para sa linyang ito.';
  if (/missing_permissions/.test(status)) return 'Walang pahintulot sa Text to Speech ang API key. I-edit ang key sa ElevenLabs.';
  if (code === 401) return 'Hindi tinanggap ang API key. Palitan ito sa Home.';
  if (code === 429) return 'Masyadong maraming sabay na gawa. Maghintay sandali at ulitin.';
  return 'ElevenLabs ' + code + ': ' + (message || status || 'may naging problema').slice(0, 200);
}

function cacheGet_(id) {
  const c = CacheService.getUserCache(), n = Number(c.get(id));
  if (!n) return null;
  const keys = Array.from({ length: n }, (_, i) => id + i), got = c.getAll(keys);
  return keys.every(k => got[k]) ? keys.map(k => got[k]).join('') : null;
}

function cachePut_(id, data) {
  try {
    const parts = {}, n = Math.ceil(data.length / CACHE_CHUNK);
    for (let i = 0; i < n; i++) parts[id + i] = data.substr(i * CACHE_CHUNK, CACHE_CHUNK);
    const c = CacheService.getUserCache();
    c.putAll(parts, 21600);
    c.put(id, String(n), 21600);
  } catch (e) { /* ayos lang kahit hindi ma-cache */ }
}

/* Mga proyekto: naka-hati sa User Properties. */
function readState_() {
  const all = PropertiesService.getUserProperties().getProperties(), n = Number(all.n);
  if (!n) return null;
  let s = '';
  for (let i = 0; i < n; i++) s += all['s' + i] || '';
  try { return JSON.parse(s); } catch (e) { return null; }
}

function saveState(json) {
  JSON.parse(json);
  // ASCII lang para tumugma ang bilang ng character sa bilang ng byte.
  const s = json.replace(/[^\x00-\x7f]/g, c => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4));
  if (s.length > 400000) return { error: 'Puno na ang imbakan. Magbura ng lumang proyekto.' };
  const lock = LockService.getUserLock();
  lock.waitLock(10000);
  try {
    const store = PropertiesService.getUserProperties(), old = Number(store.getProperty('n')) || 0, next = {};
    const n = Math.ceil(s.length / CHUNK);
    for (let i = 0; i < n; i++) next['s' + i] = s.substr(i * CHUNK, CHUNK);
    next.n = String(n);
    store.setProperties(next);
    for (let i = n; i < old; i++) store.deleteProperty('s' + i);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
