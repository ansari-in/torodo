import http from 'node:http';
import { createRecoveryApp } from './src/auth.js';

const PORT = Number(process.env.PORT || 3000);
const app = createRecoveryApp({ dbPath: process.env.DB_PATH || 'recovery.db' });

// Seed demo users (passwords are hashed with scrypt + random salt)
app.addUser('customer1', 'demo-pass-1', 'customer');
app.addUser('desk1', 'demo-pass-2', 'desk');
app.addUser('owner1', 'demo-pass-3', 'owner');

function sendJson(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); } catch (err) { reject(err); }
    });
    req.on('error', reject);
  });
}

function getToken(req) {
  const auth = req.headers.authorization || '';
  return auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const token = getToken(req);

  if (req.method === 'POST' && url.pathname === '/api/login') {
    const body = await readJson(req);
    const out = app.login(body.username, body.password);
    return sendJson(res, out.status, out.body);
  }
  if (req.method === 'POST' && url.pathname === '/api/logout') {
    const out = app.logout(token);
    return sendJson(res, out.status, out.body);
  }
  if (req.method === 'GET' && url.pathname === '/api/bookings/export') {
    const out = app.exportBookings(token);
    return sendJson(res, out.status, out.body);
  }
  if (req.method === 'GET' && url.pathname === '/api/activity-log') {
    const out = app.getActivityLog(token);
    return sendJson(res, out.status, out.body);
  }
  if (req.method === 'POST' && url.pathname === '/api/staff') {
    const body = await readJson(req);
    const out = app.manageStaff(token, body.username, body.password, body.role);
    return sendJson(res, out.status, out.body);
  }
  const mArchive = /^\/api\/bookings\/(\d+)\/archive$/.exec(url.pathname);
  if (req.method === 'POST' && mArchive) {
    const body = await readJson(req);
    const out = app.archiveBooking(token, mArchive[1], body.reason || '');
    return sendJson(res, out.status, out.body);
  }
  const mRestore = /^\/api\/bookings\/(\d+)\/restore$/.exec(url.pathname);
  if (req.method === 'POST' && mRestore) {
    const out = app.restoreBooking(token, mRestore[1]);
    return sendJson(res, out.status, out.body);
  }
  const mPrice = /^\/api\/bookings\/(\d+)\/price$/.exec(url.pathname);
  if (req.method === 'PATCH' && mPrice) {
    const body = await readJson(req);
    const out = app.changePrice(token, mPrice[1], body.amount_inr);
    return sendJson(res, out.status, out.body);
  }
  if (req.method === 'DELETE' && /^\/api\/bookings\/\d+$/.test(url.pathname)) {
    const out = app.deleteForever(token);
    return sendJson(res, out.status, out.body);
  }
  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`Task 6 server running at http://localhost:${PORT}`);
});
