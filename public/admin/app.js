'use strict';
{
const $ = id => document.getElementById(id), C = Core;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let S = null, tab = 'dashboard', qr = 'local', beep = null, onPick = null, seq = 0;
const biz = () => S.settings.mode === 'business';

async function api(path, body, method) {
  const form = body instanceof FormData, opt = body === undefined && !method ? {} : { method: method || 'POST', headers: { 'x-s2p': '1', ...(form ? {} : { 'Content-Type': 'application/json' }) }, body: form ? body : body && JSON.stringify(body) };
  let r; try { r = await fetch('api/' + path, opt); } catch { throw new Error('Sarado ang print server. Buksan ulit ang START.bat.'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'May problema sa server'); return d;
}
let tt; const toast = m => { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, 5000); };
const act = fn => async e => { const b = e && e.currentTarget; if (b) b.disabled = true; try { await fn(b); } catch (x) { toast(x.message); } if (b) b.disabled = false; };
const ask = text => new Promise(ok => { $('askText').textContent = text; $('askNo').onclick = () => $('ask').close(); $('askYes').onclick = () => { ok(true); $('ask').close(); }; $('ask').onclose = () => ok(false); $('ask').showModal(); });
const on = (sel, fn, ev = 'onclick') => $('view').querySelectorAll(sel).forEach(b => { b[ev] = act(() => fn(b)); });
const pick = (fn, o = {}) => { onPick = fn; const p = $('pick'); p.value = ''; p.accept = o.accept || ''; p.multiple = !!o.multiple; p.click(); };
$('pick').onchange = act(() => onPick([...$('pick').files]));
const when = t => new Date(t).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const opt = (list, v) => list.map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
const ymd = d => new Date(d - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 10);

const TABS = { dashboard: 'Dashboard', jobs: 'Print Jobs', settings: 'Printer Settings', files: 'File Transfer', reports: 'Sales Reports' };
const name = k => k === 'reports' && !biz() ? 'Print Reports' : TABS[k];
function shell() {
  const s = S.settings; document.documentElement.dataset.theme = s.theme; $('shop').textContent = s.shopName;
  const n = { jobs: S.approvals, files: S.unread };
  $('nav').innerHTML = Object.keys(TABS).map(k => `<a href="#${k}" class="${k === tab ? 'on' : ''}">${name(k)}${n[k] ? `<em>${n[k]}</em>` : ''}</a>`).join('');
  $('title').textContent = name(tab); $('sub').textContent = biz() ? 'Business mode: may bayad' : 'Personal mode: libre';
  $('ready').className = 'tag ' + (s.printer ? 'ok' : 'bad'); $('ready').textContent = s.printer ? 'Printer configured' : 'Walang printer';
}
const refresh = async () => { S = await api('state'); shell(); };
async function go() {
  tab = TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard';
  const my = ++seq; await refresh(); if (my === seq) await VIEW[tab]();
}
const later = act(go); addEventListener('hashchange', () => later());

const MODES = { business: ['Business', 'May presyo sa piso, bayad at sales report.'], personal: ['Personal', 'Libre. Walang presyong makikita ang magpapaprint.'] };
const modeButtons = m => Object.entries(MODES).map(([k, [t, d]]) => `<button type="button" data-mode="${k}" aria-pressed="${k === m}"><b>${t}</b>${d}</button>`).join('');

const STAT = { approval: ['Kailangan ng approval', 'warn'], queued: ['Nakapila', ''], printing: ['Ipinapadala', ''], sent: ['Sent to printer', 'ok'], failed: ['Failed', 'bad'], rejected: ['Rejected', 'bad'] };
function table(jobs) {
  if (!jobs.length) return '<p class="note">Wala pang print job dito.</p>';
  const money = biz() || jobs.some(j => j.mode === 'business');
  return `<div class="scroll"><table><tr><th>Job / File<th>Pages<th>Printer<th>Paper / Color<th class="n">Copies${money ? '<th class="n">Amount' : ''}<th>Status${money ? '<th>Payment' : ''}<th>Actions</tr>${jobs.map(j => {
    const b = [], add = (a, t, c = '') => b.push(`<button class="${c}" data-act="${a}" data-id="${esc(j.id)}">${t}</button>`), st = STAT[j.status] || [j.status, ''];
    if (j.status === 'approval') { add('approve', 'Approve', 'blue'); add('reject', 'Reject', 'red'); }
    if (j.status === 'failed' && j.hasFile) add('retry', 'Retry', 'blue');
    if (j.mode === 'business' && j.amount && !['rejected', 'failed'].includes(j.status)) { if (j.payment === 'unpaid') { add('paid', 'Mark paid'); add('free', 'Libre'); } else add('unpaid', 'Undo'); }
    const pay = j.payment === 'paid' ? '<span class="tag ok">Paid</span>' : j.payment === 'free' ? '<span class="tag">Libre</span>' : '<span class="tag warn">Unpaid</span>';
    return `<tr><td class="f">${esc(j.name)}<small>${esc(j.id)} · ${when(j.time)}</small>${j.error ? `<small class="err">${esc(j.error)}</small>` : ''}<td>${esc(j.pageCount)} / ${esc(j.totalPages)}${j.pages ? `<small>${esc(j.pages)}</small>` : ''}<td>${esc(j.printer)}${j.sentTo && j.sentTo !== j.printer ? `<small>→ ${esc(j.sentTo)}</small>` : ''}<td>${j.size === 'Custom' ? esc(`${j.customW}×${j.customH} mm`) : esc(j.size)} / ${j.color === 'color' ? 'Color' : 'B&amp;W'}<small>${esc(C.PAPER_TYPES[j.paperType])}, ${esc(C.QUALITIES[j.quality])}${j.note ? ': ' + esc(j.note) : ''}</small><td class="n">${esc(j.copies)}${money ? `<td class="n">${j.mode === 'business' ? C.peso(j.amount) : '—'}` : ''}<td><span class="tag ${st[1]}">${esc(st[0])}</span>${money ? `<td>${pay}` : ''}<td><div class="btns">${b.join('')}</div></tr>`;
  }).join('')}</table></div>`;
}
const jobActions = () => on('[data-act]', async b => { await api(`jobs/${b.dataset.id}/${b.dataset.act}`, {}); await go(); });
const tiles = l => `<div class="tiles">${l.map(([t, v]) => `<div class="card"><span>${t}</span><b>${v}</b></div>`).join('')}</div>`;

/* Filters shared by Print Jobs and Reports */
const F = { period: 'today', from: '', to: '', q: '', status: '' };
function range() {
  const d = new Date(); d.setHours(0, 0, 0, 0); const to = ymd(d);
  if (F.period === 'custom') return;
  if (F.period === 'all') { F.from = F.to = ''; return; }
  if (F.period === 'week') d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  if (F.period === 'month') d.setDate(1);
  F.from = ymd(d); F.to = to;
}
const query = () => new URLSearchParams({ from: F.from, to: F.to, q: F.q, status: F.status });
const filters = () => `<div class="filters"><label>Period<select data-f="period">${opt([['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['all', 'All records'], ['custom', 'Custom date range']], F.period)}</select></label><label>From<input type="date" data-f="from" value="${F.from}"></label><label>To<input type="date" data-f="to" value="${F.to}"></label><label>Search file<input data-f="q" value="${esc(F.q)}" placeholder="File name o job"></label><label>Status<select data-f="status">${opt([['', 'All jobs'], ['approval', 'Approval'], ['sent', 'Sent to printer'], ['failed', 'Failed'], ...(biz() ? [['unpaid', 'Unpaid'], ['paid', 'Paid'], ['free', 'Libre']] : [])], F.status)}</select></label></div>
<div class="btns"><a class="btn navy" href="api/export.csv?${esc(query())}">Export CSV</a><a class="btn navy" href="api/export.xlsx?${esc(query())}">Export Excel</a><a class="btn navy" href="api/backup">Backup</a><button data-do="restore">Restore</button><button class="red" data-do="clear">Clear filtered records</button></div>`;
function wireFilters() {
  on('[data-f]', async b => { const k = b.dataset.f; F[k] = b.value; if (k === 'from' || k === 'to') F.period = 'custom'; await go(); }, 'onchange');
  on('[data-do=restore]', () => pick(async ([f]) => { let d; try { d = JSON.parse(await f.text()); } catch { throw new Error('Hindi ito backup file'); } if (!await ask('Papalitan ng backup ang settings, at idadagdag ang mga job na wala pa rito. Ituloy?')) return; const r = await api('restore', d); await go(); toast(`Na-restore. ${r.added} job ang nadagdag.`); }, { accept: '.json' }));
  on('[data-do=clear]', async () => { const n = lastJobs.summary.jobs; if (!n) return toast('Walang ibubura'); if (!await ask(`Buburahin nang tuluyan ang ${n} record sa filter na ito. Mag-Backup muna kung kailangan. Hindi kasama ang mga nakapila pa.`)) return; const r = await api('jobs-clear', { ...F }); await go(); toast(`${r.removed} record ang nabura`); });
}
let lastJobs = null;
const money = m => biz() ? [['Recorded total', C.peso(m.total)], ['Marked paid', C.peso(m.paid)]] : [];

const VIEW = {
  async dashboard() {
    const s = S.settings, t = S.tunnel, l = S.links, u = qr === 'mobile' ? l.mobile : l.local;
    $('view').innerHTML = `<div class="modes noprint">${modeButtons(s.mode)}</div><div class="noprint">${tiles([['Print jobs today', S.today.jobs], ['Pages today', S.today.pages], ...(biz() ? [['Total today', C.peso(S.today.total)], ['Paid today', C.peso(S.today.paid)]] : [['Files received', S.unread]])])}</div>
<div class="split"><div class="card poster"><h2>SCAN 2 PRINT</h2><p>${esc(s.shopName)}</p>${u ? `<img alt="QR code ng customer page" src="api/qr/${qr}?v=${encodeURIComponent(u)}">` : '<div class="noqr">Buksan muna ang internet tunnel para magkaroon ng QR.</div>'}<p>I-scan gamit ang phone camera</p>
<div class="btns seg noprint"><button data-qr="local" aria-pressed="${qr === 'local'}">Same WiFi</button><button data-qr="mobile" aria-pressed="${qr === 'mobile'}">Mobile Data</button></div>
<p class="url noprint">${esc(u)}</p><div class="btns noprint">${u ? `<a class="btn" href="api/qr/${qr}?dl=1">Save QR PNG</a><button data-do="copy">Copy link</button><button data-do="poster">Print poster</button>` : ''}</div></div>
<div class="noprint"><div class="card"><h2>Connection at printing</h2><p>Windows printer: <b>${esc(s.printer || 'Wala pang napili')}</b></p>${s.printer === S.testPrinter ? '<p class="note warn">Test printer ang gamit. Walang lalabas na papel; PDF lang ang nase-save sa data/test-prints.</p>' : ''}${s.requirePassword ? '' : '<p class="note warn">Walang print password. Kahit sino na may link ay makakapag-print.</p>'}
<div class="btns"><a class="btn navy" href="#settings">Printer setup</a><button data-do="test">Test print</button><a class="btn" target="_blank" href="${esc(l.pc)}">Buksan ang customer page</a></div></div>
<div class="card"><h2>Mobile data access</h2><p class="hint">Para makapag-print kahit hindi naka-WiFi. Nagbabago ang libreng link tuwing bubuksan, kaya mag-print ng bagong QR.</p>${s.publicUrl ? `<p class="note">Permanent URL: ${esc(s.publicUrl)}</p>` : `<p><span class="tag ${t.status === 'on' ? 'ok' : t.status === 'starting' ? 'warn' : ''}">${{ on: 'Bukas', starting: 'Binubuksan', off: 'Sarado' }[t.status]}</span></p>${t.error ? `<p class="err">${esc(t.error)}</p>` : ''}<div class="btns"><button class="blue" data-do="tunnel">${t.status === 'off' ? 'Start internet tunnel' : 'Stop tunnel'}</button></div>`}</div></div></div>
<div class="card noprint"><h2>Recent print jobs</h2>${table(S.recent)}</div>`;
    on('[data-mode]', async b => { if (b.dataset.mode === s.mode) return; await api('settings', { mode: b.dataset.mode }); await go(); toast(biz() ? 'Business mode na: may presyo ang bagong jobs' : 'Personal mode na: libre ang bagong jobs'); });
    on('[data-qr]', async b => { qr = b.dataset.qr; await go(); });
    on('[data-do=copy]', async () => { await navigator.clipboard.writeText(u); toast('Nakopya ang link'); });
    on('[data-do=poster]', () => print());
    on('[data-do=test]', async () => { await api('test-print', {}); toast('Naipadala ang test page sa printer'); });
    on('[data-do=tunnel]', async () => { const start = t.status === 'off'; if (start) qr = 'mobile'; await api('tunnel', { on: start }); await go(); });
    jobActions();
  },
  async jobs() {
    range(); const my = seq, d = await api('jobs?' + query()); if (my !== seq) return; lastJobs = d;
    $('view').innerHTML = `<div class="card"><h2>Print queue</h2>${filters()}<p>${d.summary.jobs} record · ${d.summary.pages} pages${biz() ? ` · ${C.peso(d.summary.total)} total · ${C.peso(d.summary.paid)} marked paid` : ''}</p>${table(d.jobs)}${d.summary.jobs > 300 ? '<p class="hint">300 lang ang nakikita dito. Kumpleto ang nasa export.</p>' : ''}</div>`;
    wireFilters(); jobActions();
  },
  async reports() {
    range(); const my = seq, d = await api('jobs?' + query()); if (my !== seq) return; lastJobs = d;
    const v = x => biz() ? x.total : x.pages, max = Math.max(1, ...d.days.map(v));
    $('view').innerHTML = tiles([['Print jobs', d.summary.jobs], ['Pages', d.summary.pages], ...money(d.summary)]) + `<div class="card"><h2>${biz() ? 'Sales history' : 'Print history'}</h2>${biz() ? '<p class="hint">Hindi kasama sa total ang libre, failed at rejected. Ang Paid ay ang minarkahan mong bayad na.</p>' : ''}${filters()}${d.days.length ? `<div class="scroll"><table><tr><th>Araw<th class="n">Jobs<th class="n">Pages${biz() ? '<th class="n">Total<th class="n">Paid' : ''}<th style="width:35%">${biz() ? 'Total bawat araw' : 'Pages bawat araw'}</tr>${d.days.map(x => `<tr><td>${new Date(x.day + 'T00:00').toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}<td class="n">${x.jobs}<td class="n">${x.pages}${biz() ? `<td class="n">${C.peso(x.total)}<td class="n">${C.peso(x.paid)}` : ''}<td><div class="bar" style="width:${v(x) / max * 100}%"></div></tr>`).join('')}</table></div>` : '<p class="note">Walang record sa petsang ito.</p>'}</div>`;
    wireFilters();
  },
  async files() {
    const my = seq, l = await api('transfers'); if (my !== seq) return;
    $('view').innerHTML = `<div class="card"><h2>Received at sent files</h2><p class="hint">Para ibalik ang na-edit na file, pindutin ang Send back sa file ng customer. Mabubura ang files pagkalipas ng 24 oras. Huwag magbukas ng .exe o file na hindi mo inaasahan.</p><div class="btns"><button data-do="read">Mark all read</button></div>${l.length ? `<div class="scroll"><table><tr><th>File<th>Direction<th class="n">Size<th>Session<th>Actions</tr>${l.map(t => `<tr><td class="f">${t.dir === 'received' && !t.read ? '<span class="tag warn">Bago</span> ' : ''}${esc(t.name)}<small>${when(t.time)}</small><td>${t.dir === 'sent' ? 'Sent' + (t.got ? '<small>na-download na</small>' : '') : 'Received'}<td class="n">${C.size(t.size)}<td>${esc(t.code)}<td><div class="btns"><a class="btn" href="api/transfers/${t.id}">Download</a>${t.dir === 'received' ? `<button class="blue" data-reply="${t.id}">Send back</button>` : ''}<button class="red" data-del="${t.id}">Delete</button></div></tr>`).join('')}</table></div>` : '<p class="note">Wala pang file. Lalabas dito ang ipapadala gamit ang “Send Files to PC”.</p>'}</div>`;
    on('[data-do=read]', async () => { await api('transfers-read', {}); await go(); });
    on('[data-reply]', b => pick(async fs => { const f = new FormData(); fs.forEach(x => f.append('files', x, x.name)); await api(`transfers/${b.dataset.reply}/reply`, f); await go(); toast('Naipadala sa phone ng customer'); }, { multiple: true }));
    on('[data-del]', async b => { if (await ask('Burahin ang file na ito?')) { await api('transfers/' + b.dataset.del, undefined, 'DELETE'); await go(); } });
  },
  settings() {
    const s = S.settings, names = [...new Set([s.printer, ...S.printers].filter(Boolean))], P = names.map(n => [n, n]);
    const types = Object.entries(C.PAPER_TYPES), sizes = [['', 'Lahat'], ...Object.keys(C.SIZES).map(k => [k, k])], qs = [['', 'Lahat'], ...Object.entries(C.QUALITIES)], anyP = [['', 'Lahat'], ...P];
    const php = c => c == null ? '' : (c / 100).toFixed(2), num = (k, v, ph = '') => `<input data-k="${k}" type="number" min="0" step="0.25" value="${php(v)}" placeholder="${ph}">`;
    const sel = (k, list, v) => `<select data-k="${k}">${opt(list, v)}</select>`, ck = (k, t, d = '') => `<label class="ck"><input type="checkbox" id="${k}"${s[k] ? ' checked' : ''}><span><b>${t}</b>${d ? '<br>' + d : ''}</span></label>`, tx = (k, t, ph = '') => `<label>${t}<input id="${k}" value="${esc(s[k])}" placeholder="${esc(ph)}"></label>`;
    const rate = r => `<div class="line rate"><label>Paper type${sel('paperType', types, r.paperType)}</label><label>Size${sel('size', sizes, r.size)}</label><label>Printer${sel('printer', anyP, r.printer)}</label><label>B&amp;W ₱${num('bw', r.bw, 'Not set')}</label><label>Color ₱${num('color', r.color, 'Not set')}</label><button type="button" class="red" data-x>Remove</button></div>`;
    const preset = r => `<div class="line preset"><label>Paper type${sel('paperType', [['', 'Lahat'], ...types], r.paperType)}</label><label>Size${sel('size', sizes, r.size)}</label><label>Quality${sel('quality', qs, r.quality)}</label><label>Piniling printer${sel('printer', anyP, r.printer)}</label><label>Ipadala sa${sel('target', P, r.target)}</label><button type="button" class="red" data-x>Remove</button></div>`;
    $('view').innerHTML = `<div class="modes" id="mode">${modeButtons(s.mode)}</div><div class="two"><div class="card"><h2>Printer settings</h2><div class="withbtn"><label>Windows printer name<select id="printer">${opt([['', 'Pumili ng printer'], ...P], s.printer)}</select></label><button class="navy" data-do="detect">Detect</button></div><p class="hint">I-install muna ang printer driver sa Windows.</p>
${ck('autoPrint', 'Automatic printing', 'Print agad. Kapag naka-off, kailangan mong i-approve ang bawat job.')}${ck('approveOthers', 'Approval muna sa “Others” at Custom size')}${ck('deleteAfterPrint', 'Burahin ang print file pagkapadala sa printer')}${ck('enableWord', 'Tumanggap ng DOC / DOCX')}
<label>Document engine<select id="wordEngine">${opt([['auto', 'Automatic (Word, tapos LibreOffice)'], ['word', 'Microsoft Word lang'], ['libreoffice', 'LibreOffice lang']], s.wordEngine)}</select></label>${tx('sumatraPath', 'SumatraPDF EXE path (optional)', 'Awtomatiko')}<p class="hint">${S.sumatra ? 'Nakita: ' + esc(S.sumatra) : 'Hindi nakita ang SumatraPDF. Hindi makakapag-print.'}<br>LibreOffice: ${S.office ? 'nakita' : 'hindi nakita'}</p></div>
<div><div class="card" data-biz><h2>Price per printed page</h2><div class="pair"><label>Black &amp; White (₱)${num('priceBw', s.priceBw)}</label><label>Colored (₱)${num('priceColor', s.priceColor)}</label></div></div>
<div class="card"><h2>Internet access</h2>${tx('publicUrl', 'Permanent public HTTPS URL (optional)', 'https://print.example.com')}<p class="hint">Kung may sariling domain, itutok ito sa http://127.0.0.1:${esc(new URL(S.links.pc).port)}. Huwag itutok sa admin port.</p>${tx('cloudflaredPath', 'Cloudflared EXE path (optional)', 'Awtomatiko')}<label>WiFi address ng PC<select id="lanIp">${opt([['', 'Awtomatiko'], ...S.links.ips.map(i => [i.ip, `${i.ip} (${i.name})`])], s.lanIp)}</select></label><button class="red" data-do="token">Reset customer QR</button><p class="hint">Hindi na gagana ang mga lumang QR pagkatapos nito.</p></div></div></div>
<div class="card"><h2>Mga printer ng customer</h2>${ck('allowPrinterChoice', 'Payagang pumili ng printer ang customer')}<div id="cp">${P.filter(([n]) => n !== s.printer).map(([n]) => `<label class="ck"><input type="checkbox" value="${esc(n)}"${s.customerPrinters.includes(n) ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('') || '<p class="hint">Isa lang ang printer.</p>'}</div></div>
<div class="card"><h2>Photo at quality presets</h2><p class="hint">Ang paper type, quality, 4R, 5R at Custom ay galing sa printing preferences ng Windows. Mag-add ng pangalawang kopya ng printer sa Windows, i-set ang preferences nito (hal. Glossy, High, 4x6), tapos ituro rito. Kung walang preset, normal na settings ng printer ang gagamitin.</p><div id="presets">${s.presets.map(preset).join('')}</div><div class="btns"><button data-do="addPreset">+ Add preset</button></div></div>
<div class="card" data-biz><h2>Presyo bawat paper type</h2><p class="hint">Kapag walang tugma rito, ang B&amp;W at Colored na presyo sa itaas ang gagamitin.</p><div id="rates">${s.rates.map(rate).join('')}</div><div class="btns"><button data-do="addRate">+ Add price</button></div></div>
<div class="card"><h2>Security at appearance</h2><div class="two"><div>${tx('shopName', 'Pangalan ng shop')}<label>Theme<select id="theme">${opt([['light', 'White'], ['dark', 'Black']], s.theme)}</select></label></div><div>${ck('requirePassword', 'Humingi ng password bago mag-print', 'Para sa customer lang.')}<label>Print password<input id="password" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" placeholder="${s.hasPassword ? 'Iwanang blangko para hindi magbago' : 'Bagong 3–6 na numero'}"></label></div></div></div>
<div class="save"><button class="blue" data-do="save">Save Settings</button><span id="dirty"></span></div>`;
    let mode = s.mode; const v = $('view');
    const showBiz = () => { v.querySelectorAll('[data-biz]').forEach(e => { e.hidden = mode !== 'business'; }); v.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode)); };
    const dirty = () => { $('dirty').textContent = 'May hindi pa nase-save'; };
    showBiz(); v.oninput = () => { if (tab === 'settings' && $('dirty')) dirty(); };
    on('[data-mode]', b => { mode = b.dataset.mode; showBiz(); dirty(); });
    const rm = () => v.querySelectorAll('[data-x]').forEach(b => { b.onclick = () => { b.parentElement.remove(); dirty(); }; }); rm();
    on('[data-do=addRate]', () => { $('rates').insertAdjacentHTML('beforeend', rate({ paperType: 'glossy', size: '', printer: '' })); rm(); dirty(); });
    on('[data-do=addPreset]', () => { $('presets').insertAdjacentHTML('beforeend', preset({ paperType: 'glossy', size: '', quality: '', printer: '', target: s.printer })); rm(); dirty(); });
    on('[data-do=detect]', async () => { const l = await api('printers', {}), cur = $('printer').value; $('printer').innerHTML = opt([['', 'Pumili ng printer'], ...[...new Set([cur, ...l].filter(Boolean))].map(n => [n, n])], cur); toast(`${l.length - 1} printer ang nakita sa PC`); });
    on('[data-do=token]', async () => { if (await ask('Hindi na gagana ang lahat ng naka-print na QR. Gumawa ng bago?')) { await api('token', {}); await refresh(); toast('Bago na ang QR. Nasa Dashboard.'); } });
    on('[data-do=save]', async () => {
      const cents = x => x === '' ? null : Math.round(Number(x) * 100), rows = c => [...v.querySelectorAll('.' + c)].map(r => Object.fromEntries([...r.querySelectorAll('[data-k]')].map(i => [i.dataset.k, i.type === 'number' ? cents(i.value) : i.value])));
      const b = { mode, rates: rows('rate'), presets: rows('preset'), customerPrinters: [...$('cp').querySelectorAll('input:checked')].map(i => i.value), password: $('password').value };
      for (const k of ['printer', 'wordEngine', 'sumatraPath', 'publicUrl', 'cloudflaredPath', 'lanIp', 'shopName', 'theme']) b[k] = $(k).value;
      for (const k of ['autoPrint', 'approveOthers', 'deleteAfterPrint', 'enableWord', 'allowPrinterChoice', 'requirePassword']) b[k] = $(k).checked;
      for (const k of ['priceBw', 'priceColor']) b[k] = cents(v.querySelector(`[data-k=${k}]`).value);
      await api('settings', b); await go(); toast('Na-save ang settings');
    });
  }
};

/* First run */
function first() {
  let m = 'business'; const draw = () => { $('firstMode').innerHTML = modeButtons(m); $('firstMode').querySelectorAll('button').forEach(b => { b.onclick = () => { m = b.dataset.mode; draw(); }; }); };
  draw(); $('first').oncancel = e => e.preventDefault(); $('first').showModal();
  $('first').querySelector('form').onsubmit = e => { e.preventDefault(); $('fGo').click(); };
  $('fGo').onclick = async () => { try { const p = $('fPass').value; await api('settings', { mode: m, shopName: $('fShop').value, password: p, requirePassword: !!p, setupDone: true }); $('first').close(); location.hash = 'settings'; await go(); toast('Piliin ang printer mo, tapos Save Settings'); } catch (e) { $('fErr').textContent = e.message; } };
}
/* New work arrives while the page is open */
addEventListener('pointerdown', () => { beep = beep || new AudioContext(); }, { once: true });
function ring() { if (!beep) return; const o = beep.createOscillator(), g = beep.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.15, beep.currentTime); g.gain.exponentialRampToValueAtTime(0.001, beep.currentTime + 0.5); o.connect(g).connect(beep.destination); o.start(); o.stop(beep.currentTime + 0.5); }
const key = () => S && JSON.stringify([S.recent, S.unread, S.lastFile, S.tunnel, S.approvals, S.links.local, S.links.mobile]);
setInterval(async () => {
  if (!S || document.querySelector('dialog[open]')) return;
  const old = key(), j = S.lastJob, f = S.lastFile;
  try {
    await refresh();
    if (S.lastJob && S.lastJob !== j) { ring(); toast('May bagong print job'); }
    if (S.lastFile && S.lastFile !== f) { ring(); toast('May bagong file mula sa customer'); }
    // Never redraw under someone who is typing
    if (key() !== old && tab !== 'settings' && !/^(INPUT|SELECT)$/.test(document.activeElement.tagName)) await go();
  } catch (e) { $('ready').className = 'tag bad'; $('ready').textContent = 'Sarado ang server'; }
}, 3000);
go().then(() => { if (!S.settings.setupDone) first(); }).catch(e => { $('view').textContent = e.message; });
}
