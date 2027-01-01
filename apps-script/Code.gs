/**
 * InfinityLab sa Google Apps Script. Ito lang ang kailangang i-paste.
 * Ang page ay kinukuha sa repo, kaya laging bago. Ang mga boses ay nasa folder na "InfinityLab Voices" sa Drive mo.
 */
const PAGE = 'https://raw.githubusercontent.com/mykel0428/new/claude/brave-brown-wzgoa1/index.html';
const CHUNK = 8000;        // 9 KB ang limit ng bawat property

function doGet() {
  const boot = { state: readState_() };
  // Hindi puwedeng maisara ng laman ng script ng user ang <script> tag.
  const json = JSON.stringify(boot).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  let samples = '', page;
  try { samples = HtmlService.createHtmlOutputFromFile('Samples').getContent(); } catch (e) { /* opsyonal ang Samples.html */ }
  try { page = HtmlService.createHtmlOutputFromFile('Index').getContent(); } catch (e) {
    page = UrlFetchApp.fetch(PAGE).getContentText('UTF-8').replace(/<meta [^>]*>\n?|<title>.*?<\/title>\n?/g, '');
  }
  const html = page.replace('<head>', () => '<head><script>window.BOOT=' + json + '</script>' + samples);
  return HtmlService.createHtmlOutput(html)
    .setTitle('InfinityLab')
    .addMetaTag('viewport', 'width=device-width,initial-scale=1');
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
  if (s.length > 400000) return { error: 'Storage is full. Delete an old project.' };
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

/* Mga boses: isang WAV bawat boses sa Drive, nasa description ang detalye. */
function voiceFolder_() {
  const store = PropertiesService.getUserProperties(), id = store.getProperty('voices');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { /* nawala, gagawa ng bago */ } }
  const made = DriveApp.createFolder('InfinityLab Voices');
  store.setProperty('voices', made.getId());
  return made;
}

function voiceFile_(id) {
  if (!/^my-[a-z0-9]+$/.test(id)) throw new Error('That voice was not found.');
  const found = voiceFolder_().getFilesByName(id + '.wav');
  if (!found.hasNext()) throw new Error('That voice was not found.');
  return found.next();
}

function voiceList() {
  const list = [], files = voiceFolder_().getFiles();
  while (files.hasNext()) {
    const f = files.next();
    if (!/^my-[a-z0-9]+\.wav$/.test(f.getName())) continue;
    try {
      const v = JSON.parse(f.getDescription());
      if (!v.removed) list.push(Object.assign(v, { id: f.getName().slice(0, -4) }));
    } catch (e) { /* hindi sa atin */ }
  }
  return list.sort((a, b) => b.at - a.at);
}

function voiceClip(id) { return Utilities.base64Encode(voiceFile_(id).getBlob().getBytes()); }

function voiceSave(id, meta, data) {
  if (!/^my-[a-z0-9]+$/.test(id)) throw new Error('The voice was not saved.');
  JSON.parse(meta);
  voiceFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(data), 'audio/wav', id + '.wav')).setDescription(meta);
  return { id: id };
}

/* Isang boses lang bawat karakter. */
function voiceAssign(id, who) {
  who = /^bx-[a-z]+$/.test(who) ? who : '';
  voiceList().forEach(v => {
    const next = v.id === id ? who : (who && v.for === who ? '' : v.for || '');
    if ((v.for || '') === next) return;
    const key = v.id;
    delete v.id;
    v.for = next;
    voiceFile_(key).setDescription(JSON.stringify(v));
  });
  return { ok: true };
}

/* Itinatago lang, hindi binubura, kaya puwedeng ibalik. */
function voiceTrash(id, out) {
  const f = voiceFile_(id), v = JSON.parse(f.getDescription());
  v.removed = !!out;
  f.setDescription(JSON.stringify(v));
  return { ok: true };
}
