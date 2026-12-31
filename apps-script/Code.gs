/** InfinityLab server: nagbubukas ng page at nagse-save ng mga proyekto. Walang ibang serbisyong kinokonekta. */
const CHUNK = 8000;        // 9 KB ang limit ng bawat property

function doGet() {
  const boot = { state: readState_() };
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
