'use strict';
const { spawn } = require('child_process');
const customer = require('./src/customer'), admin = require('./src/admin'), queue = require('./src/queue'), printer = require('./src/printer'), tunnel = require('./src/tunnel');
const ports = { admin: +process.env.ADMIN_PORT || 8788, customer: +process.env.CUSTOMER_PORT || 8789 };

const listen = (app, port, host) => app.listen(port, host).on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Bukas na ang Scan 2 Print, o may ibang gumagamit ng port ${port}. Isara muna iyon.` : e.message);
  process.exit(1);
});
listen(admin.build(ports), ports.admin, '127.0.0.1').on('listening', async () => {
  const url = `http://127.0.0.1:${ports.admin}`;
  console.log(`\n  SCAN 2 PRINT\n  Admin (dito sa PC):  ${url}\n  Customer (WiFi):     ${admin.links(ports.customer).local}\n\n  Huwag isara ang window na ito habang gumagamit.\n`);
  await printer.listPrinters(); queue.recover(); customer.cleanup();
  if (process.platform === 'win32' && !process.env.NO_OPEN) spawn('cmd', ['/c', 'start', '', url], { windowsHide: true });
});
listen(customer.build(), ports.customer, '0.0.0.0'); // phones and the tunnel can reach only this one
setInterval(customer.cleanup, 600e3);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { tunnel.stop(); process.exit(0); });
