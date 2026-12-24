'use strict';
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
let proc = null, state = { status: 'off', url: '', error: '' };

function find(custom) {
  if (custom) return custom;
  const c = [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).map(p => path.join(p, 'cloudflared', 'cloudflared.exe'));
  return c.find(f => fs.existsSync(f)) || 'cloudflared';
}
function start(exe, port) {
  if (proc) return;
  state = { status: 'starting', url: '', error: '' };
  const p = proc = spawn(find(exe), ['tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:' + port], { windowsHide: true });
  let tail = '';
  const read = d => {
    tail = (tail + d).slice(-4000);
    const m = tail.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/);
    if (m && proc === p) state = { status: 'on', url: m[0], error: '' };
  };
  p.stdout.on('data', read); p.stderr.on('data', read);
  p.on('error', e => { if (proc === p) { proc = null; state = { status: 'off', url: '', error: e.code === 'ENOENT' ? 'Hindi makita ang cloudflared. I-run ang INSTALL.bat o ilagay ang path sa Printer Settings.' : e.message }; } });
  p.on('exit', () => { if (proc === p) { proc = null; state = { status: 'off', url: '', error: 'Naputol ang tunnel. ' + (tail.match(/ERR .*/g) || ['']).pop().slice(0, 200) }; } });
}
function stop() { const p = proc; proc = null; state = { status: 'off', url: '', error: '' }; if (p) p.kill(); }
process.on('exit', () => proc && proc.kill());
module.exports = { start, stop, state: () => state };
