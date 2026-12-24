'use strict';
{
const $ = id => document.getElementById(id), C = Core;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let cfg = {}, files = [], kind = '', prep = null, busy = false, wanted = '', img = null, corners = [], rows = {}, timer = 0;

async function api(path, opt) {
  let r;
  try { r = await fetch('api/' + path, opt); } catch { throw new Error('No connection to the print server. Check your WiFi or data.'); }
  const d = await r.json().catch(() => ({ error: r.status === 404 ? 'This QR code is no longer valid. Scan the new one.' : r.status === 413 ? 'The file is too big' : 'Something went wrong on the server' }));
  if (!r.ok) throw Object.assign(new Error(d.error), { code: d.code, status: r.status });
  return d;
}
const err = m => { $('err').textContent = m || ''; $('err').hidden = !m; };
function show(id) {
  clearInterval(timer);
  document.querySelectorAll('main>section').forEach(s => { s.hidden = s.id !== id; });
  scrollTo(0, 0);
  if (id === 'home') { files = []; prep = null; $('password').value = ''; clearTimeout(shotTimer); load(); }
  if (id === 'receive') { inbox(); timer = setInterval(inbox, 5000); }
}
document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => show(b.dataset.go); });

const MENU = [
  ['photo', 'Take Photo', 'Use your phone camera', '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>'],
  ['scan', 'Scan Document', 'Camera, crop & enhance', '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 9h8M8 12h8M8 15h5"/>'],
  ['gallery', 'Gallery', 'Choose a picture', '<path d="M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4"/><circle cx="15.5" cy="8.5" r="1.5"/>'],
  ['upload', 'Upload File', 'PDF, Word or image', '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>'],
  ['send', 'Send Files to PC', 'Send files for editing', '<path d="M12 20V5M6 11l6-6 6 6"/>'],
  ['receive', 'Receive Files from PC', 'Download edited files', '<path d="M12 4v15M6 13l6 6 6-6"/>']
];
function menu() {
  $('menu').innerHTML = MENU.map(([k, t, d, p]) => `<button data-k="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg><span><b>${t}</b><small>${k === 'upload' && cfg.enableWord === false ? 'PDF or image' : d}</small></span>${k === 'receive' && cfg.newFiles ? `<em>${+cfg.newFiles}</em>` : ''}</button>`).join('');
  $('menu').querySelectorAll('button').forEach(b => { b.onclick = () => ['send', 'receive'].includes(b.dataset.k) ? show(b.dataset.k) : choose(b.dataset.k); });
}
function choose(k) {
  wanted = k; const p = $('pick');
  p.value = ''; p.removeAttribute('capture');
  p.multiple = ['gallery', 'send'].includes(k);
  p.accept = k === 'send' ? '' : k === 'upload' ? '.pdf,.jpg,.jpeg,.png' + (cfg.enableWord ? ',.doc,.docx' : '') : 'image/*';
  if (k === 'photo' || k === 'scan') p.setAttribute('capture', 'environment');
  p.click();
}
$('pick').onchange = async () => {
  const l = [...$('pick').files]; if (!l.length) return;
  if (wanted === 'send') return sendFiles(l);
  try {
    if (wanted === 'scan') return openScan(l[0]);
    const big = l.find(f => f.size > 26214400);
    if (wanted === 'upload' && !/^image\//.test(l[0].type)) {
      if (big) throw new Error('Files can be up to 25 MB');
      files = [l[0]]; kind = 'file';
    } else {
      if (l.length > 20) throw new Error('Print up to 20 pictures at a time');
      const out = []; for (const f of l) out.push(await jpeg(f));
      files = out; kind = wanted;
    }
    configure();
  } catch (e) { configure(); err(e.message); }
};

function decode(file) {
  return new Promise((ok, no) => {
    const i = new Image(), u = URL.createObjectURL(file);
    i.onload = () => { URL.revokeObjectURL(u); ok(i); };
    i.onerror = () => { URL.revokeObjectURL(u); no(new Error('This picture cannot be opened. Use a JPG or PNG.')); };
    i.src = u;
  });
}
function shrink(i, max) {
  const k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
  return c;
}
const toFile = (c, name) => new Promise((ok, no) => c.toBlob(b => b ? ok(new File([b], name, { type: 'image/jpeg' })) : no(new Error('The phone does not have enough memory')), 'image/jpeg', 0.92));
// Redrawing applies the camera's rotation and turns HEIC or WebP into JPG when the phone can open it.
const jpeg = async f => toFile(shrink(await decode(f), 3600), f.name.replace(/\.[^.]*$/, '') + '.jpg');

/* Scan: drag four corners, then flatten the page */
async function openScan(f) {
  const c = shrink(await decode(f), 2200), v = $('cv');
  v.width = c.width; v.height = c.height; v.getContext('2d').drawImage(c, 0, 0); img = c;
  const w = c.width, h = c.height, a = 0.06;
  corners = [[w * a, h * a], [w * (1 - a), h * a], [w * (1 - a), h * (1 - a)], [w * a, h * (1 - a)]];
  show('scan'); overlay();
}
function overlay() {
  const o = $('ov'), w = img.width, h = img.height;
  o.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const k = w / ($('cv').clientWidth || 360);
  o.innerHTML = `<polygon points="${corners.map(p => p.join()).join(' ')}" vector-effect="non-scaling-stroke"/>` + corners.map((p, i) => `<circle data-i="${i}" cx="${p[0]}" cy="${p[1]}" r="${15 * k}" vector-effect="non-scaling-stroke"/>`).join('');
}
let drag = -1;
const at = e => { const r = $('cv').getBoundingClientRect(); return [(e.clientX - r.left) / r.width * img.width, (e.clientY - r.top) / r.height * img.height]; };
$('stage').onpointerdown = e => { const p = at(e), d = corners.map(c => Math.hypot(c[0] - p[0], c[1] - p[1])); drag = d.indexOf(Math.min(...d)); $('stage').setPointerCapture(e.pointerId); };
$('stage').onpointermove = e => { if (drag < 0) return; const p = at(e); corners[drag] = [Math.max(0, Math.min(img.width - 1, p[0])), Math.max(0, Math.min(img.height - 1, p[1]))]; overlay(); };
$('stage').onpointerup = $('stage').onpointercancel = () => { drag = -1; };

function solve(A, b) { // Gaussian elimination
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    if (Math.abs(A[i][i]) < 1e-9) throw new Error('Move the four corners apart');
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; }
  }
  const x = []; for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; }
  return x;
}
function flatten(src, q, look) {
  const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const W = Math.round(Math.max(len(q[0], q[1]), len(q[3], q[2]))), H = Math.round(Math.max(len(q[0], q[3]), len(q[1], q[2])));
  if (W < 40 || H < 40) throw new Error('The selected area is too small');
  const to = [[0, 0], [W, 0], [W, H], [0, H]], A = [], b = [];
  to.forEach(([x, y], i) => { const [u, v] = q[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(u, v); });
  const h = solve(A, b), sw = src.width, sh = src.height, S = src.getContext('2d').getImageData(0, 0, sw, sh).data;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const cx = c.getContext('2d'), out = cx.createImageData(W, H), D = out.data;
  for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, p += 4) {
    const z = h[6] * x + h[7] * y + 1, u = Math.max(0, Math.min(sw - 1.001, (h[0] * x + h[1] * y + h[2]) / z)), v = Math.max(0, Math.min(sh - 1.001, (h[3] * x + h[4] * y + h[5]) / z));
    const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, a = (y0 * sw + x0) * 4, d = y0 + 1 < sh ? a + sw * 4 : a, r = x0 + 1 < sw ? 4 : 0;
    for (let k = 0; k < 3; k++) D[p + k] = (S[a + k] * (1 - fx) + S[a + r + k] * fx) * (1 - fy) + (S[d + k] * (1 - fx) + S[d + r + k] * fx) * fy;
    D[p + 3] = 255;
  }
  if (look !== 'none') { // stretch between ink and paper so the paper turns white
    // The commonest bright level of each channel is the paper, so tinted light is removed too.
    const g = look === 'gray', white = [], black = [];
    for (let k = 0; k < 3; k++) {
      const n = new Uint32Array(256); for (let i = k; i < D.length; i += 4) n[D[i]]++;
      const pick = f => { let t = W * H * f, i = 0; while (i < 255 && (t -= n[i]) > 0) i++; return i; };
      white[k] = Math.max(60, pick(0.6)); black[k] = Math.min(pick(0.02), white[k] * 0.45);
    }
    for (let i = 0; i < D.length; i += 4) {
      for (let k = 0; k < 3; k++) D[i + k] = (D[i + k] - black[k]) * 255 / (white[k] - black[k]);
      if (g) D[i] = D[i + 1] = D[i + 2] = (D[i] * 77 + D[i + 1] * 150 + D[i + 2] * 29) >> 8;
    }
  }
  cx.putImageData(out, 0, 0); return c;
}
$('scanOk').onclick = async () => {
  try { files = [...(kind === 'scan' ? files : []), await toFile(flatten(img, corners, $('look').value), `Scan ${files.length + 1}.jpg`)]; kind = 'scan'; configure(); }
  catch (e) { configure(); err(e.message); }
};
$('addPage').onclick = () => choose('scan');
$('change').onclick = () => show('home');

/* Settings and price */
const fill = (id, list) => { const old = $(id).value; $(id).innerHTML = list.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join(''); if (list.some(l => l[0] === old)) $(id).value = old; };
fill('paperType', Object.entries(C.PAPER_TYPES)); fill('quality', Object.entries(C.QUALITIES));
fill('size', Object.entries(C.SIZE_LABELS));

function configure() {
  if (!files.length) { show('home'); return; }
  prep = null; show('setup'); err('');
  $('fname').textContent = files.length > 1 ? `${files.length} pages (${files[0].name})` : files[0].name;
  $('fsize').textContent = C.size(files.reduce((n, f) => n + f.size, 0));
  const pic = /^image\//.test(files[0].type), t = $('thumb');
  URL.revokeObjectURL(t.src); t.hidden = !pic; if (pic) t.src = URL.createObjectURL(files[0]);
  $('wordHint').hidden = !/\.docx?$/i.test(files[0].name);
  $('addPage').hidden = kind !== 'scan' || files.length >= 20;
  $('pages').value = ''; $('pageMode').value = 'all'; refresh();
}
const opts = () => ({ paperType: $('paperType').value, quality: $('quality').value, size: $('size').value, printer: cfg.printer, fit: $('fit').value, color: $('color').value, copies: Number($('copies').value), customW: $('customW').value, customH: $('customH').value, note: $('note').value });
function count() { return prep ? C.parsePages($('pageMode').value === 'some' ? $('pages').value || '0' : '', prep.pages).length : 0; }
function refresh() {
  const o = opts(), biz = cfg.mode === 'business', each = C.pagePrice(cfg, o);
  $('custom').hidden = o.size !== 'Custom'; $('noteBox').hidden = o.paperType !== 'others';
  $('pagesBox').hidden = !prep; $('pages').hidden = $('pageMode').value !== 'some'; $('addPage').disabled = $('change').disabled = busy;
  $('money').hidden = !biz; $('passBox').hidden = !(prep && cfg.requirePassword);
  let n = 0; try { n = count(); } catch {}
  $('each').textContent = C.peso(each); $('total').textContent = prep ? C.peso(each * n * o.copies) : '—';
  if (prep) { $('picked').textContent = `${n} of ${prep.pages} selected`; shot(o, n); }
  $('sheet').hidden = !prep;
  $('fitHint').textContent = o.fit === 'original' ? 'Keeps the layout and margins of the file, centered on the paper.' : ['photo', 'gallery'].includes(kind) || (kind === 'file' && /^image/.test(files[0]?.type)) ? 'Centered with no blank edges. The outer part of the photo may be cut to match the paper.' : 'Centered, with the same margin on every side.';
  $('sum').textContent = prep ? `${n} ${n === 1 ? 'page' : 'pages'} × ${o.copies} ${o.copies === 1 ? 'copy' : 'copies'}` : biz ? 'Continue to see the preview, page count and price.' : 'Continue to see the preview and page count.';
  $('go').textContent = busy ? (prep ? 'Sending…' : 'Preparing…') : prep ? 'Print Now' : 'Continue to Print'; $('go').disabled = busy || !files.length;
}
$('setup').addEventListener('input', () => { err(''); refresh(); });
$('go').onclick = async () => {
  if (busy) return;
  busy = true; err(''); refresh();
  try {
    if (!prep) {
      const f = new FormData(); if (kind === 'scan') f.append('scan', '1'); files.forEach(x => f.append('files', x, x.name));
      prep = await api('prepare', { method: 'POST', body: f });
    } else {
      const o = opts(), n = count();
      const r = await api('print', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...o, id: prep.id, pages: $('pageMode').value === 'some' ? $('pages').value : '', password: $('password').value, ...(cfg.mode === 'business' ? { expect: C.pagePrice(cfg, o) * n * o.copies } : {}) }) });
      busy = false; show('done'); watch(r.id); return;
    }
  } catch (e) { err(e.message); if (e.code === 'price') load(); if (e.status === 404) prep = null; }
  busy = false; refresh();
};

// Preview of the finished sheet, redrawn shortly after the last change
let shotTimer = 0, shotKey = '';
function shot(o, n) {
  const pages = $('pageMode').value === 'some' ? $('pages').value : '', q = new URLSearchParams({ ...o, copies: 1, pages }), key = prep.id + q;
  $('preview').href = `api/prepared/${prep.id}.pdf?${q}`;
  if (key === shotKey || !n) return;
  shotKey = key; $('shot').className = 'wait'; clearTimeout(shotTimer);
  $('shotNo').textContent = pages ? C.parsePages(pages, prep.pages)[0] : 1;
  const src = `api/prepared/${prep.id}.png?${q}`; shotTimer = setTimeout(() => { $('shot').src = src; }, 350);
}
$('shot').onload = $('shot').onerror = () => { $('shot').className = ''; };

const TEXT = {
  approval: ['⏳', 'Waiting for approval', 'Please tell the operator that you sent a file.'], queued: ['⏳', 'In the queue', 'One moment.'], printing: ['⏳', 'Sending to the printer', 'One moment.'],
  sent: ['✓', 'Sent to printer', 'Pick up your print at the printer.'], failed: ['!', 'Not printed', 'Please tell the operator. The reason is shown on the dashboard.'], rejected: ['!', 'Not accepted', 'Please talk to the operator.']
};
function watch(id) {
  const tick = async () => {
    try {
      const j = await api('job/' + id), t = TEXT[j.status];
      $('mark').textContent = t[0]; $('dTitle').textContent = t[1]; $('dText').textContent = t[2]; $('dJob').textContent = 'Job ' + j.id;
      $('dAmt').textContent = (j.mode === 'business' ? C.peso(j.amount) + ' · ' : '') + 'Printer #' + j.printerNo;
      if (['sent', 'failed', 'rejected'].includes(j.status)) clearInterval(timer);
    } catch (e) { $('dText').textContent = e.message; }
  };
  ['mark', 'dTitle', 'dText', 'dJob', 'dAmt'].forEach(k => { $(k).textContent = ''; });
  timer = setInterval(tick, 1500); tick();
}

/* File transfer */
$('pickSend').onclick = () => choose('send');
async function sendFiles(l) {
  $('pickSend').disabled = true; $('sendMsg').textContent = 'Sending…';
  try {
    if (l.some(f => f.size > 26214400)) throw new Error('Files can be up to 25 MB');
    const f = new FormData(); l.forEach(x => f.append('files', x, x.name));
    const r = await api('transfer', { method: 'POST', body: f });
    $('sendMsg').textContent = `${r.ok} ${r.ok === 1 ? 'file' : 'files'} sent. Give your session code to the operator.`;
  } catch (e) { $('sendMsg').textContent = e.message; }
  $('pickSend').disabled = false;
}
async function inbox() {
  try {
    const l = await api('transfers');
    $('inbox').innerHTML = l.length ? l.map(t => `<div class="got"><div>${esc(t.name)}<small>${C.size(t.size)}${t.got ? ' · downloaded' : ''}</small></div><a class="small" href="api/transfer/${esc(t.id)}">Download</a></div>`).join('') : '<p>No files for you yet.</p>';
  } catch (e) { $('inbox').textContent = e.message; }
}
async function load() {
  try {
    cfg = await api('config'); document.documentElement.dataset.theme = cfg.theme; $('shop').textContent = document.title = cfg.shopName;
    document.querySelectorAll('.sid').forEach(e => { e.textContent = cfg.session; });
    $('where').textContent = `Printer #${cfg.printerNo} · ${cfg.printerName}`; $('where').hidden = false; $('notReady').hidden = cfg.ready;
    menu(); refresh();
  } catch (e) { $('menu').textContent = e.message; }
}
menu(); load();
}
