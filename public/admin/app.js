'use strict';
{
const $ = id => document.getElementById(id), C = Core;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let S = null, tab = 'dashboard', qr = 'local', cur = '', beep = null, onPick = null, seq = 0;
const biz = () => S.settings.mode === 'business', own = () => S.user.role === 'owner';
const no = id => { const x = S.stations.find(t => t.id === id); return x ? '#' + x.no : ''; };

async function api(path, body, method) {
  const form = body instanceof FormData, opt = body === undefined && !method ? {} : { method: method || 'POST', headers: { 'x-s2p': '1', ...(form ? {} : { 'Content-Type': 'application/json' }) }, body: form ? body : body && JSON.stringify(body) };
  let r; try { r = await fetch('api/' + path, opt); } catch { throw new Error('The print server is closed. Open START.bat again.'); }
  const d = await r.json().catch(() => ({})); if (r.status === 401 && S) { S = null; gate(); } if (!r.ok) throw new Error(d.error || 'Something went wrong on the server'); return d;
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

const TABS = { dashboard: 'Dashboard', jobs: 'Print Jobs', files: 'File Transfer', reports: 'Sales Reports', team: 'Printers & Admins', settings: 'Settings' };
const tabs = () => Object.keys(TABS).filter(k => own() || !['team', 'settings'].includes(k));
const name = k => k === 'reports' && !biz() ? 'Print Reports' : TABS[k];
function shell() {
  const s = S.settings, n = { jobs: S.approvals, files: S.unread }, bad = S.stations.filter(x => !x.printer);
  document.documentElement.dataset.theme = s.theme; $('shop').textContent = s.shopName; $('who').textContent = S.user.name; $('role').textContent = own() ? 'Owner' : 'Admin of ' + (S.stations.map(x => 'Printer #' + x.no).join(', ') || 'no printer yet');
  $('nav').innerHTML = tabs().map(k => `<a href="#${k}" class="${k === tab ? 'on' : ''}">${esc(name(k))}${n[k] ? `<em>${n[k]}</em>` : ''}</a>`).join('');
  $('title').textContent = name(tab); $('sub').textContent = biz() ? 'Business mode: customers pay' : 'Personal mode: free printing';
  $('ready').className = 'tag ' + (S.stations.length && !bad.length ? 'ok' : 'bad'); $('ready').textContent = !S.stations.length ? 'No printer assigned' : bad.length ? `Printer #${bad[0].no} is not set up` : S.stations.length === 1 ? 'Printer ready' : `${S.stations.length} printers ready`;
}
const refresh = async () => { S = await api('state'); if (!S.stations.some(x => x.id === cur)) cur = (S.stations[0] || {}).id || ''; shell(); };
async function go() {
  await refresh(); const t = location.hash.slice(1); tab = tabs().includes(t) ? t : 'dashboard'; shell();
  ++seq; await VIEW[tab]();
}
const later = act(go); addEventListener('hashchange', () => later());

const MODES = { business: ['Business', 'Prices in pesos, payments and sales reports.'], personal: ['Personal', 'Free. Phones do not show any price.'] };
const modeButtons = m => Object.entries(MODES).map(([k, [t, d]]) => `<button type="button" data-mode="${k}" aria-pressed="${k === m}"><b>${t}</b>${d}</button>`).join('');

const STAT = { approval: ['Needs approval', 'warn'], queued: ['In queue', ''], printing: ['Sending', ''], sent: ['Sent to printer', 'ok'], failed: ['Failed', 'bad'], rejected: ['Rejected', 'bad'] };
function table(jobs) {
  if (!jobs.length) return '<p class="note">No print jobs here yet.</p>';
  const money = biz() || jobs.some(j => j.mode === 'business');
  return `<div class="scroll"><table><tr><th>Job / File<th>Pages<th>Printer<th>Paper / Color<th class="n">Copies${money ? '<th class="n">Amount' : ''}<th>Status${money ? '<th>Payment' : ''}<th>Actions</tr>${jobs.map(j => {
    const b = [], add = (a, t, c = '') => b.push(`<button class="${c}" data-act="${a}" data-id="${esc(j.id)}">${t}</button>`), st = STAT[j.status] || [j.status, ''];
    if (j.status === 'approval') { add('approve', 'Approve', 'blue'); add('reject', 'Reject', 'red'); }
    if (j.status === 'failed' && j.hasFile) add('retry', 'Retry', 'blue');
    if (j.mode === 'business' && j.amount && !['rejected', 'failed'].includes(j.status)) { if (j.payment === 'unpaid') { add('paid', 'Mark paid'); add('free', 'Free'); } else add('unpaid', 'Undo'); }
    const pay = j.payment === 'paid' ? '<span class="tag ok">Paid</span>' : j.payment === 'free' ? '<span class="tag">Free</span>' : '<span class="tag warn">Unpaid</span>';
    return `<tr><td class="f">${esc(j.name)}<small>${esc(j.id)} · ${when(j.time)}${j.by ? ' · ' + esc(j.by) : ''}</small>${j.error ? `<small class="err">${esc(j.error)}</small>` : ''}<td>${esc(j.pageCount)} / ${esc(j.totalPages)}${j.pages ? `<small>${esc(j.pages)}</small>` : ''}<td>#${esc(j.stationNo || 1)} ${esc(j.printer)}${j.sentTo && j.sentTo !== j.printer ? `<small>→ ${esc(j.sentTo)}</small>` : ''}<td>${j.size === 'Custom' ? esc(`${j.customW}×${j.customH} mm`) : esc(j.size)} / ${j.color === 'color' ? 'Color' : 'B&amp;W'}<small>${esc(C.PAPER_TYPES[j.paperType])}, ${esc(C.QUALITIES[j.quality])}${j.note ? ': ' + esc(j.note) : ''}</small><td class="n">${esc(j.copies)}${money ? `<td class="n">${j.mode === 'business' ? C.peso(j.amount) : '—'}` : ''}<td><span class="tag ${st[1]}">${esc(st[0])}</span>${money ? `<td>${pay}` : ''}<td><div class="btns">${b.join('')}</div></tr>`;
  }).join('')}</table></div>`;
}
const jobActions = () => on('[data-act]', async b => { await api(`jobs/${b.dataset.id}/${b.dataset.act}`, {}); await go(); });
const tiles = l => `<div class="tiles">${l.map(([t, v]) => `<div class="card"><span>${t}</span><b>${v}</b></div>`).join('')}</div>`;

/* Filters shared by Print Jobs and Reports */
const F = { period: 'today', from: '', to: '', q: '', status: '', station: '' };
function range() {
  const d = new Date(); d.setHours(0, 0, 0, 0); const to = ymd(d);
  if (F.period === 'custom') return;
  if (F.period === 'all') { F.from = F.to = ''; return; }
  if (F.period === 'week') d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  if (F.period === 'month') d.setDate(1);
  F.from = ymd(d); F.to = to;
}
const query = () => new URLSearchParams({ from: F.from, to: F.to, q: F.q, status: F.status, station: F.station });
const filters = () => `<div class="filters"><label>Period<select data-f="period">${opt([['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['all', 'All records'], ['custom', 'Custom date range']], F.period)}</select></label><label>From<input type="date" data-f="from" value="${F.from}"></label><label>To<input type="date" data-f="to" value="${F.to}"></label><label>Search file<input data-f="q" value="${esc(F.q)}" placeholder="File name or job"></label><label>Status<select data-f="status">${opt([['', 'All jobs'], ['approval', 'Approval'], ['sent', 'Sent to printer'], ['failed', 'Failed'], ...(biz() ? [['unpaid', 'Unpaid'], ['paid', 'Paid'], ['free', 'Free']] : [])], F.status)}</select></label>${S.stations.length > 1 ? `<label>Printer<select data-f="station">${opt([['', 'All printers'], ...S.stations.map(x => [x.id, `#${x.no} ${x.name}`])], F.station)}</select></label>` : ''}</div>
<div class="btns"><a class="btn navy" href="api/export.csv?${esc(query())}">Export CSV</a><a class="btn navy" href="api/export.xlsx?${esc(query())}">Export Excel</a>${own() ? '<a class="btn navy" href="api/backup">Backup</a><button data-do="restore">Restore</button><button class="red" data-do="clear">Clear filtered records</button>' : ''}</div>`;
function wireFilters() {
  on('[data-f]', async b => { const k = b.dataset.f; F[k] = b.value; if (k === 'from' || k === 'to') F.period = 'custom'; await go(); }, 'onchange');
  on('[data-do=restore]', () => pick(async ([f]) => { let d; try { d = JSON.parse(await f.text()); } catch { throw new Error('This is not a backup file'); } if (!await ask('The backup replaces your settings and adds the jobs that are not here yet. Printers and admins stay as they are. Continue?')) return; const r = await api('restore', d); await go(); toast(`Restored. ${r.added} jobs were added.`); }, { accept: '.json' }));
  on('[data-do=clear]', async () => { const n = lastJobs.summary.jobs; if (!n) return toast('There is nothing to clear'); if (!await ask(`This permanently deletes the ${n} records in this filter. Make a backup first if you need them. Waiting jobs are kept.`)) return; const r = await api('jobs-clear', { ...F }); await go(); toast(`${r.removed} records were deleted`); });
}
let lastJobs = null;
const money = m => biz() ? [['Recorded total', C.peso(m.total)], ['Marked paid', C.peso(m.paid)]] : [];

const VIEW = {
  async dashboard() {
    const s = S.settings, t = S.tunnel, st = S.stations.find(x => x.id === cur);
    if (!st) { $('view').innerHTML = '<p class="note">The owner has not assigned a printer to you yet.</p>'; return; }
    const u = qr === 'mobile' ? st.links.mobile : st.links.local;
    $('view').innerHTML = `${own() ? `<div class="modes noprint">${modeButtons(s.mode)}</div>` : ''}<div class="noprint">${tiles([['Print jobs today', S.today.jobs], ['Pages today', S.today.pages], ...(biz() ? [['Total today', C.peso(S.today.total)], ['Paid today', C.peso(S.today.paid)]] : [['New files', S.unread]])])}</div>
${S.stations.length > 1 ? `<div class="btns seg noprint" role="group" aria-label="Printer">${S.stations.map(x => `<button data-st="${x.id}" aria-pressed="${x.id === cur}">#${x.no} ${esc(x.name)}${x.approvals ? ` (${x.approvals})` : ''}</button>`).join('')}</div>` : ''}
<div class="split"><div class="card poster"><h2>SCAN 2 PRINT</h2><p>${esc(s.shopName)}</p><p class="no"><b>Printer #${st.no}</b> · ${esc(st.name)}</p>${u ? `<img alt="QR code of printer ${st.no}" src="api/qr/${st.id}/${qr}?v=${encodeURIComponent(u)}">` : '<div class="noqr">Start the internet tunnel first to get this QR code.</div>'}<p>Scan with your phone camera</p>
<div class="btns seg noprint"><button data-qr="local" aria-pressed="${qr === 'local'}">Same WiFi</button><button data-qr="mobile" aria-pressed="${qr === 'mobile'}">Mobile Data</button></div>
<p class="url noprint">${esc(u)}</p><div class="btns noprint">${u ? `<a class="btn" href="api/qr/${st.id}/${qr}?dl=1">Save QR PNG</a><button data-do="copy">Copy link</button><button data-do="poster">Print poster</button>` : ''}</div></div>
<div class="noprint"><div class="card"><h2>Printer #${st.no}</h2><p>Windows printer: <b>${esc(st.printer || 'Not chosen yet')}</b></p>${st.printer === S.testPrinter ? '<p class="note warn">This is the test printer. No paper comes out; PDFs are saved in data/test-prints.</p>' : ''}${s.requirePassword ? '' : '<p class="note warn">There is no print password. Anyone with the link can print.</p>'}
<div class="btns">${own() ? '<a class="btn navy" href="#team">Printer setup</a>' : ''}<button data-do="test"${st.printer ? '' : ' disabled'}>Test print</button>${own() ? `<a class="btn" target="_blank" href="${esc(st.links.pc)}">Open customer page</a>` : ''}</div></div>
<div class="card"><h2>Mobile data access</h2>${s.publicUrl ? `<p class="note">Permanent URL: ${esc(s.publicUrl)}</p>` : `<p class="hint">Lets people print without joining your WiFi. The free link changes every time it is started, so print new QR codes after that.</p><p><span class="tag ${t.status === 'on' ? 'ok' : t.status === 'starting' ? 'warn' : ''}">${{ on: 'Open', starting: 'Starting', off: 'Closed' }[t.status]}</span></p>${own() ? `${t.error ? `<p class="err">${esc(t.error)}</p>` : ''}<div class="btns"><button class="blue" data-do="tunnel">${t.status === 'off' ? 'Start internet tunnel' : 'Stop tunnel'}</button></div>` : ''}`}</div></div></div>
<div class="card noprint"><h2>Recent print jobs</h2>${table(S.recent)}</div>`;
    on('[data-mode]', async b => { if (b.dataset.mode === s.mode) return; await api('settings', { mode: b.dataset.mode }); await go(); toast(biz() ? 'Business mode is on. New jobs have a price.' : 'Personal mode is on. New jobs are free.'); });
    on('[data-qr]', async b => { qr = b.dataset.qr; await go(); });
    on('[data-st]', async b => { cur = b.dataset.st; await go(); });
    on('[data-do=copy]', async () => { try { await navigator.clipboard.writeText(u); toast('Link copied'); } catch { toast('Select the link and copy it'); } });
    on('[data-do=poster]', () => print());
    on('[data-do=test]', async () => { await api('test-print/' + st.id, {}); toast('Test page sent to the printer'); });
    on('[data-do=tunnel]', async () => { const start = t.status === 'off'; if (start) qr = 'mobile'; await api('tunnel', { on: start }); await go(); });
    jobActions();
  },
  async jobs() {
    range(); const my = seq, d = await api('jobs?' + query()); if (my !== seq) return; lastJobs = d;
    $('view').innerHTML = `<div class="card"><h2>Print queue</h2>${filters()}<p>${d.summary.jobs} records · ${d.summary.pages} pages${biz() ? ` · ${C.peso(d.summary.total)} total · ${C.peso(d.summary.paid)} marked paid` : ''}</p>${table(d.jobs)}${d.summary.jobs > 300 ? '<p class="hint">Only 300 are shown here. The export has all of them.</p>' : ''}</div>`;
    wireFilters(); jobActions();
  },
  async reports() {
    range(); const my = seq, d = await api('jobs?' + query()); if (my !== seq) return; lastJobs = d;
    const v = x => biz() ? x.total : x.pages, max = Math.max(1, ...d.days.map(v));
    $('view').innerHTML = tiles([['Print jobs', d.summary.jobs], ['Pages', d.summary.pages], ...money(d.summary)]) + `<div class="card"><h2>${biz() ? 'Sales history' : 'Print history'}</h2>${biz() ? '<p class="hint">The total leaves out free, failed and rejected jobs. Paid counts the jobs you marked as paid.</p>' : ''}${filters()}${d.days.length ? `<div class="scroll"><table><tr><th>Day<th class="n">Jobs<th class="n">Pages${biz() ? '<th class="n">Total<th class="n">Paid' : ''}<th style="width:35%">${biz() ? 'Total per day' : 'Pages per day'}</tr>${d.days.map(x => `<tr><td>${new Date(x.day + 'T00:00').toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}<td class="n">${x.jobs}<td class="n">${x.pages}${biz() ? `<td class="n">${C.peso(x.total)}<td class="n">${C.peso(x.paid)}` : ''}<td><div class="bar" style="width:${v(x) / max * 100}%"></div></tr>`).join('')}</table></div>` : '<p class="note">No records for these dates.</p>'}</div>`;
    wireFilters();
  },
  async files() {
    const my = seq, l = await api('transfers'); if (my !== seq) return;
    $('view').innerHTML = `<div class="card"><h2>Received and sent files</h2><p class="hint">To return an edited file, press Send back on the customer’s file. Files are deleted after 24 hours. Never open an .exe or a file you did not expect.</p><div class="btns"><button data-do="read">Mark all read</button></div>${l.length ? `<div class="scroll"><table><tr><th>File<th>Direction<th class="n">Size<th>Printer<th>Session<th>Actions</tr>${l.map(t => `<tr><td class="f">${t.dir === 'received' && !t.read ? '<span class="tag warn">New</span> ' : ''}${esc(t.name)}<small>${when(t.time)}</small><td>${t.dir === 'sent' ? 'Sent' + (t.got ? '<small>downloaded</small>' : '') : 'Received'}<td class="n">${C.size(t.size)}<td>#${esc(t.stationNo || 1)}<td>${esc(t.code)}<td><div class="btns"><a class="btn" href="api/transfers/${t.id}">Download</a>${t.dir === 'received' ? `<button class="blue" data-reply="${t.id}">Send back</button>` : ''}<button class="red" data-del="${t.id}">Delete</button></div></tr>`).join('')}</table></div>` : '<p class="note">No files yet. Files sent with “Send Files to PC” appear here.</p>'}</div>`;
    on('[data-do=read]', async () => { await api('transfers-read', {}); await go(); });
    on('[data-reply]', b => pick(async fs => { const f = new FormData(); fs.forEach(x => f.append('files', x, x.name)); await api(`transfers/${b.dataset.reply}/reply`, f); await go(); toast('Sent to the customer’s phone'); }, { multiple: true }));
    on('[data-del]', async b => { if (await ask('Delete this file?')) { await api('transfers/' + b.dataset.del, undefined, 'DELETE'); await go(); } });
  },
  team() {
    const names = [...new Set([...S.printers, ...S.stations.map(x => x.printer)].filter(Boolean))], P = [['', 'Choose a printer'], ...names.map(n => [n, n])];
    const ck = (v, t, c) => `<label class="ck"><input type="checkbox" value="${esc(v)}"${c ? ' checked' : ''}><span>${esc(t)}</span></label>`;
    $('view').innerHTML = `<div class="btns"><button class="blue" data-do="addSt">+ Add printer</button><button data-do="detect">Detect Windows printers</button></div><p class="hint">Each printer has its own number, QR code and admins. A printer on another PC works too: share it in Windows, then add it to this PC as a network printer.</p>
${S.stations.map(x => `<div class="card pr" data-card="${x.id}"><h2>Printer #${x.no}</h2><label>Name<input id="n-${x.id}" maxlength="40" value="${esc(x.name)}"></label><label>Windows printer<select id="p-${x.id}">${opt(P, x.printer)}</select></label>
<div><b>Admins of this printer</b><div class="checks" data-admins>${S.admins.map(a => ck(a.id, a.name, a.stations.includes(x.id))).join('') || '<span class="hint">No admins yet. You can add one below.</span>'}</div></div><div class="btns"><button class="blue" data-save="${x.id}">Save</button><button data-qrof="${x.id}">Show QR</button><button data-reset="${x.id}">New QR</button>${S.stations.length > 1 ? `<button class="red" data-rm="${x.id}">Remove</button>` : ''}</div></div>`).join('')}
<div class="card"><h2>Admins</h2><p class="hint">Admins see only the jobs, files, sales and QR codes of their own printers. They cannot change prices, settings, printers or other admins.</p>${S.admins.length ? `<div class="scroll"><table><tr><th>Name<th>Email<th>Printers<th>Actions</tr>${S.admins.map(a => `<tr><td class="f">${esc(a.name)}<td>${esc(a.email)}<td>${a.stations.map(no).map(n => `<span class="tag">${n}</span>`).join(' ') || '<span class="tag warn">None</span>'}<td><div class="btns"><button data-edit="${a.id}">Assign / password</button><button class="red" data-del="${a.id}">Remove</button></div></tr>`).join('')}</table></div>` : '<p class="note">No admins yet. Only you can open this dashboard.</p>'}<div class="btns"><button class="blue" data-do="addAdmin">+ Add admin</button></div>
<label class="ck"><input type="checkbox" id="lanAdmin"${S.settings.lanAdmin ? ' checked' : ''}><span><b>Allow sign-in from other devices on the same WiFi</b><br>Turn this on if an admin uses another PC or phone. ${S.settings.lanAdmin ? `They open: ${S.adminUrls.map(u => `<b>${esc(u)}</b>`).join(' or ')}. ` : ''}Use it only on a WiFi you trust, because this connection is not encrypted.</span></label></div>`;
    const picked = box => [...box.querySelectorAll('input:checked')].map(i => i.value);
    const boxes = sel => `<b>Printers</b><div class="checks" id="aSt">${S.stations.map(x => ck(x.id, `#${x.no} ${x.name}`, sel.includes(x.id))).join('')}</div>`;
    on('[data-do=addSt]', async () => { await api('stations', { name: 'Printer ' + (Math.max(0, ...S.stations.map(x => x.no)) + 1) }); await go(); toast('Printer added. Choose its Windows printer, then Save.'); });
    on('[data-do=detect]', async () => { const l = await api('printers', {}); await go(); toast(`${l.length - 1} printers found on this PC`); });
    on('[data-save]', async b => { const id = b.dataset.save, c = b.closest('[data-card]'); await api('stations/' + id, { name: $('n-' + id).value, printer: $('p-' + id).value, admins: picked(c.querySelector('[data-admins]')) }); await go(); toast('Printer saved'); });
    on('[data-qrof]', b => { cur = b.dataset.qrof; location.hash = 'dashboard'; });
    on('[data-reset]', async b => { if (await ask(`The printed QR of Printer ${no(b.dataset.reset)} will stop working. Make a new one?`)) { await api(`stations/${b.dataset.reset}/qr`, {}); await go(); toast('The new QR is on the Dashboard'); } });
    on('[data-rm]', async b => { if (await ask(`Remove Printer ${no(b.dataset.rm)}? Its QR stops working. Old records are kept.`)) { await api('stations/' + b.dataset.rm, undefined, 'DELETE'); await go(); } });
    on('[data-do=addAdmin]', () => dialog('Add admin', `<label>Name<input id="aName" maxlength="60" required></label><label>Email<input id="aEmail" type="email" maxlength="120" required autocomplete="off"></label><label>First password<input id="aPass" type="password" minlength="8" maxlength="200" required autocomplete="new-password"></label><p class="hint">At least 8 characters. Give it to the admin; they can change it after signing in.</p>${boxes([])}`, 'Add admin', async () => { await api('admins', { name: $('aName').value, email: $('aEmail').value, password: $('aPass').value, stations: picked($('aSt')) }); await go(); toast('Admin added'); }));
    on('[data-edit]', b => { const a = S.admins.find(x => x.id === b.dataset.edit); dialog(esc(a.name), `${boxes(a.stations)}<label>New password (optional)<input id="aPass" type="password" minlength="8" maxlength="200" autocomplete="new-password" placeholder="Leave blank to keep the current one"></label>`, 'Save', async () => { await api('admins/' + a.id, { stations: picked($('aSt')), password: $('aPass').value }); await go(); toast('Admin saved'); }); });
    on('[data-del]', async b => { const a = S.admins.find(x => x.id === b.dataset.del); if (await ask(`Remove ${a.name}? They are signed out right away.`)) { await api('admins/' + a.id, undefined, 'DELETE'); await go(); } });
    $('lanAdmin').onchange = act(async () => { await api('settings', { lanAdmin: $('lanAdmin').checked }); await go(); });
  },
  settings() {
    const s = S.settings, names = [...new Set([...S.stations.map(x => x.printer), ...S.printers].filter(Boolean))], P = names.map(n => [n, n]);
    const types = Object.entries(C.PAPER_TYPES), sizes = [['', 'Any'], ...Object.keys(C.SIZES).map(k => [k, k])], qs = [['', 'Any'], ...Object.entries(C.QUALITIES)], anyP = [['', 'Any'], ...P];
    const php = c => c == null ? '' : (c / 100).toFixed(2), num = (k, v, ph = '') => `<input data-k="${k}" type="number" min="0" step="0.25" value="${php(v)}" placeholder="${ph}">`;
    const sel = (k, list, v) => `<select data-k="${k}">${opt(list, v)}</select>`, ck = (k, t, d = '') => `<label class="ck"><input type="checkbox" id="${k}"${s[k] ? ' checked' : ''}><span><b>${t}</b>${d ? '<br>' + d : ''}</span></label>`, tx = (k, t, ph = '') => `<label>${t}<input id="${k}" value="${esc(s[k])}" placeholder="${esc(ph)}"></label>`;
    const rate = r => `<div class="line rate"><label>Paper type${sel('paperType', types, r.paperType)}</label><label>Size${sel('size', sizes, r.size)}</label><label>Printer${sel('printer', anyP, r.printer)}</label><label>B&amp;W ₱${num('bw', r.bw, 'Not set')}</label><label>Color ₱${num('color', r.color, 'Not set')}</label><button type="button" class="red" data-x>Remove</button></div>`;
    const preset = r => `<div class="line preset"><label>Paper type${sel('paperType', [['', 'Any'], ...types], r.paperType)}</label><label>Size${sel('size', sizes, r.size)}</label><label>Quality${sel('quality', qs, r.quality)}</label><label>Chosen printer${sel('printer', anyP, r.printer)}</label><label>Send to${sel('target', P, r.target)}</label><button type="button" class="red" data-x>Remove</button></div>`;
    $('view').innerHTML = `<div class="modes" id="mode">${modeButtons(s.mode)}</div><div class="two"><div class="card"><h2>Printing</h2><label>Page margin (mm)<input id="margin" type="number" min="3" max="25" step="0.5" value="${esc(s.margin)}"></label><p class="hint">The same margin on the left, right, top and bottom of every print, always centered. Most printers cannot print closer than 3 mm. 4R and 5R photos have no margin.</p>
${ck('autoPrint', 'Automatic printing', 'Print right away. When this is off, you approve every job.')}${ck('approveOthers', 'Ask for approval on “Others” and Custom size')}${ck('deleteAfterPrint', 'Delete the print file after it is sent to the printer')}${ck('enableWord', 'Accept DOC / DOCX')}
<label>Document engine<select id="wordEngine">${opt([['auto', 'Automatic (Word, then LibreOffice)'], ['word', 'Microsoft Word only'], ['libreoffice', 'LibreOffice only']], s.wordEngine)}</select></label>${tx('sumatraPath', 'SumatraPDF EXE path (optional)', 'Automatic')}<p class="hint">${S.sumatra ? 'Found: ' + esc(S.sumatra) : 'SumatraPDF was not found, so nothing can print.'}<br>LibreOffice: ${S.office ? 'found' : 'not found'}</p></div>
<div><div class="card" data-biz><h2>Price per printed page</h2><div class="pair"><label>Black &amp; White (₱)${num('priceBw', s.priceBw)}</label><label>Colored (₱)${num('priceColor', s.priceColor)}</label></div></div>
<div class="card"><h2>Internet access</h2>${tx('publicUrl', 'Permanent public HTTPS URL (optional)', 'https://print.example.com')}<p class="hint">If you own a domain, point it to ${esc(S.customerPc)}. Never point it to the dashboard port.</p>${tx('cloudflaredPath', 'Cloudflared EXE path (optional)', 'Automatic')}<label>WiFi address of this PC<select id="lanIp">${opt([['', 'Automatic'], ...S.ips.map(i => [i.ip, `${i.ip} (${i.name})`])], s.lanIp)}</select></label></div></div></div>
<div class="card"><h2>Photo and quality presets</h2><p class="hint">Paper type and quality come from the printing preferences in Windows. Add a second copy of the printer in Windows, set its preferences (for example Glossy, High, 4x6), then point to it here. Without a preset, the printer’s normal settings are used.</p><div id="presets">${s.presets.map(preset).join('')}</div><div class="btns"><button data-do="addPreset">+ Add preset</button></div></div>
<div class="card" data-biz><h2>Price per paper type</h2><p class="hint">When nothing here matches, the B&amp;W and Colored prices above are used.</p><div id="rates">${s.rates.map(rate).join('')}</div><div class="btns"><button data-do="addRate">+ Add price</button></div></div>
<div class="card"><h2>Security and appearance</h2><div class="two"><div>${tx('shopName', 'Shop name')}<label>Theme<select id="theme">${opt([['light', 'White'], ['dark', 'Black']], s.theme)}</select></label></div><div>${ck('requirePassword', 'Ask for a password before printing', 'For customers only.')}<label>Print password<input id="password" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" placeholder="${s.hasPassword ? 'Leave blank to keep the current one' : 'New 3–6 digits'}"></label></div></div></div>
<div class="save"><button class="blue" data-do="save">Save Settings</button><span id="dirty"></span></div>`;
    let mode = s.mode; const v = $('view');
    const showBiz = () => { v.querySelectorAll('[data-biz]').forEach(e => { e.hidden = mode !== 'business'; }); v.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode)); };
    const dirty = () => { $('dirty').textContent = 'You have unsaved changes'; };
    showBiz(); v.oninput = () => { if (tab === 'settings' && $('dirty')) dirty(); };
    on('[data-mode]', b => { mode = b.dataset.mode; showBiz(); dirty(); });
    const rm = () => v.querySelectorAll('[data-x]').forEach(b => { b.onclick = () => { b.parentElement.remove(); dirty(); }; }); rm();
    on('[data-do=addRate]', () => { $('rates').insertAdjacentHTML('beforeend', rate({ paperType: 'glossy', size: '', printer: '' })); rm(); dirty(); });
    on('[data-do=addPreset]', () => { $('presets').insertAdjacentHTML('beforeend', preset({ paperType: 'glossy', size: '', quality: '', printer: '', target: '' })); rm(); dirty(); });
    on('[data-do=save]', async () => {
      const cents = x => x === '' ? null : Math.round(Number(x) * 100), rows = c => [...v.querySelectorAll('.' + c)].map(r => Object.fromEntries([...r.querySelectorAll('[data-k]')].map(i => [i.dataset.k, i.type === 'number' ? cents(i.value) : i.value])));
      const b = { mode, rates: rows('rate'), presets: rows('preset'), margin: $('margin').value, password: $('password').value };
      for (const k of ['wordEngine', 'sumatraPath', 'publicUrl', 'cloudflaredPath', 'lanIp', 'shopName', 'theme']) b[k] = $(k).value;
      for (const k of ['autoPrint', 'approveOthers', 'deleteAfterPrint', 'enableWord', 'requirePassword']) b[k] = $(k).checked;
      for (const k of ['priceBw', 'priceColor']) b[k] = cents(v.querySelector(`[data-k=${k}]`).value);
      await api('settings', b); await go(); toast('Settings saved');
    });
  }
};

/* Dialog with a form */
function dialog(title, html, button, done) {
  $('dlg').innerHTML = `<h2>${title}</h2>${html}<p class="err" id="dErr" role="alert"></p><div class="btns"><button type="button" id="dNo">Cancel</button><button class="blue" id="dYes">${button}</button></div>`;
  $('dNo').onclick = () => $('form').close();
  $('dlg').onsubmit = async e => { e.preventDefault(); $('dYes').disabled = true; try { await done(); $('form').close(); } catch (x) { $('dErr').textContent = x.message; $('dYes').disabled = false; } };
  $('form').showModal();
}
$('out').onclick = act(async () => { await api('logout', {}); S = null; await gate(); });
$('pw').onclick = () => dialog('Change my password', '<label>Current password<input id="oPass" type="password" required autocomplete="current-password"></label><label>New password<input id="nPass" type="password" minlength="8" maxlength="200" required autocomplete="new-password"></label>', 'Change', async () => { await api('my-password', { old: $('oPass').value, password: $('nPass').value }); toast('Password changed'); });

/* Sign in, or first setup of the owner */
async function gate() {
  const m = await api('me'), show = on => { document.body.classList.toggle('out', on); $('gate').hidden = !on; document.querySelector('aside').hidden = document.querySelector('main').hidden = on; };
  document.documentElement.dataset.theme = m.theme;
  if (m.user) { show(false); return go(); }
  document.querySelectorAll('dialog[open]').forEach(d => d.close()); $('view').textContent = ''; show(true);
  let mode = m.mode; const setup = m.setup;
  $('gShop').textContent = m.shopName; $('gSetup').hidden = !setup; $('gPass').value = $('gPass2').value = $('gErr').textContent = ''; $('gPass').autocomplete = setup ? 'new-password' : 'current-password';
  $('gTitle').textContent = setup ? 'Create the owner account' : 'Sign in'; $('gGo').textContent = setup ? 'Create and start' : 'Sign in';
  $('gText').textContent = setup ? (m.canSetup ? 'Use the owner’s email and make a password with at least 8 characters.' : 'Open this page on the print PC to create the owner account.') : 'For the owner and assigned admins only.'; $('gGo').disabled = setup && !m.canSetup;
  if (setup) $('gName').value = m.shopName;
  const draw = () => { $('gMode').innerHTML = modeButtons(mode); $('gMode').querySelectorAll('button').forEach(b => { b.onclick = () => { mode = b.dataset.mode; draw(); }; }); }; draw();
  $('gateForm').onsubmit = async e => {
    e.preventDefault(); $('gErr').textContent = ''; $('gGo').disabled = true;
    try {
      if (setup && $('gPass').value !== $('gPass2').value) throw new Error('The two passwords are not the same');
      await api(setup ? 'setup' : 'login', { email: $('gEmail').value, password: $('gPass').value, ...(setup ? { mode, shopName: $('gName').value } : {}) });
      $('gPass').value = $('gPass2').value = ''; show(false); if (setup) location.hash = 'team'; await go(); if (setup) toast('Now choose your Windows printer and press Save');
    } catch (x) { $('gErr').textContent = x.message; }
    $('gGo').disabled = false;
  };
}
/* New work arrives while the page is open */
addEventListener('pointerdown', () => { beep = beep || new AudioContext(); }, { once: true });
function ring() { if (!beep) return; const o = beep.createOscillator(), g = beep.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.15, beep.currentTime); g.gain.exponentialRampToValueAtTime(0.001, beep.currentTime + 0.5); o.connect(g).connect(beep.destination); o.start(); o.stop(beep.currentTime + 0.5); }
const key = () => S && JSON.stringify([S.recent, S.unread, S.lastFile, S.tunnel, S.approvals, S.stations]);
setInterval(async () => {
  if (!S || document.querySelector('dialog[open]')) return;
  const old = key(), j = S.lastJob, f = S.lastFile;
  try {
    await refresh();
    if (S.lastJob && S.lastJob !== j) { ring(); toast('New print job'); }
    if (S.lastFile && S.lastFile !== f) { ring(); toast('New file from a customer'); }
    // Never redraw under someone who is typing
    if (key() !== old && !['settings', 'team'].includes(tab) && !/^(INPUT|SELECT)$/.test(document.activeElement.tagName)) await go();
  } catch (e) { $('ready').className = 'tag bad'; $('ready').textContent = 'Server is closed'; }
}, 3000);
gate().catch(e => { document.body.textContent = e.message; });
}
