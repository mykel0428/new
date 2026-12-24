'use strict';
const { spawn } = require('child_process');
const customer = require('./src/customer'), admin = require('./src/admin'), queue = require('./src/queue'), printer = require('./src/printer'), tunnel = require('./src/tunnel');
if (process.argv.includes('--reset-owner')) {
  const store = require('./src/store');
  store.db.users = store.db.users.filter(u => u.role !== 'owner'); store.save();
  console.log('The owner password was removed. Open START.bat and create a new one.');
  process.exit(0);
}
const ports = { admin: +process.env.ADMIN_PORT || 8788, customer: +process.env.CUSTOMER_PORT || 8789 };

const listen = (app, port, host) => app.listen(port, host).on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Scan 2 Print is already open, or another program uses port ${port}. Close it first.` : e.message);
  process.exit(1);
});
// The dashboard itself refuses other devices unless the owner allows them
listen(admin.build(ports), ports.admin, '0.0.0.0').on('listening', async () => {
  const url = `http://127.0.0.1:${ports.admin}`;
  console.log(`\n  SCAN 2 PRINT\n  Dashboard:  ${url}\n\n  Keep this window open while you use the app.\n`);
  await printer.listPrinters(); queue.recover(); customer.cleanup();
  if (process.platform === 'win32' && !process.env.NO_OPEN) spawn('cmd', ['/c', 'start', '', url], { windowsHide: true });
});
listen(customer.build(), ports.customer, '0.0.0.0'); // what phones and the internet tunnel use
setInterval(customer.cleanup, 600e3);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { tunnel.stop(); process.exit(0); });
