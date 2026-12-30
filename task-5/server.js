import http from 'node:http';
import { createBatchSystem } from './src/batches.js';

const PORT = Number(process.env.PORT || 3000);
const sys = createBatchSystem({ dbPath: process.env.DB_PATH || 'batches.db' });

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

const PARENT_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Khelbaadi Coaching Batches</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 900px; margin: 24px auto; padding: 0 16px; color: #1f2937; }
    header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
    .card { border: 1px solid #d1d5db; border-radius: 8px; padding: 14px; margin-bottom: 12px; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 8px; }
    input, button { padding: 6px 10px; font-size: 14px; }
    button { cursor: pointer; }
    .msg { margin-top: 8px; font-weight: 600; color: #065f46; }
  </style>
</head>
<body>
  <header>
    <h1>Khelbaadi Coaching Batches</h1>
    <a href="/desk">Office Desk View →</a>
  </header>
  <div class="row">
    <input id="name" placeholder="Parent / child name" />
    <input id="phone" placeholder="Phone number (e.g. +91 98765 43210)" />
    <button onclick="load()">Check my status</button>
  </div>
  <div id="msg" class="msg"></div>
  <div id="list" style="margin-top:16px"></div>
  <script>
    async function load() {
      const phone = document.getElementById('phone').value;
      const res = await fetch('/api/courses' + (phone ? '?phone=' + encodeURIComponent(phone) : ''));
      const data = await res.json();
      document.getElementById('list').innerHTML = data.map(c => \`
        <div class="card">
          <strong>\${c.id} — \${c.name}</strong> (\${c.venue})<br/>
          \${c.days.join(', ')} · \${c.starts}–\${c.ends} · ₹\${c.monthlyFeeInr}/mo<br/>
          Places: \${c.members}/\${c.places} (<strong>\${c.freePlaces} free</strong>) · Waiting: \${c.waiting}
          \${c.yourStatus ? ' · <strong>Your status: ' + c.yourStatus + '</strong>' : ''}
          <div class="row">
            <button onclick="act('/api/join', '\${c.id}')">Join</button>
            <button onclick="act('/api/leave', '\${c.id}')">Leave</button>
          </div>
        </div>
      \`).join('');
    }
    async function act(path, courseId) {
      const name = document.getElementById('name').value;
      const phone = document.getElementById('phone').value;
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ courseId, name, phone })
      });
      const data = await res.json();
      document.getElementById('msg').textContent = courseId + ': ' + data.result;
      load();
    }
    load();
  </script>
</body>
</html>`;

const DESK_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Office Desk — Coaching Batches</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 960px; margin: 24px auto; padding: 0 16px; color: #1f2937; }
    header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
    .card { border: 1px solid #d1d5db; border-radius: 8px; padding: 14px; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td { border: 1px solid #e5e7eb; padding: 6px 8px; text-align: left; font-size: 14px; }
  </style>
</head>
<body>
  <header>
    <h1>Office Desk View</h1>
    <a href="/">← Parent Page</a>
  </header>
  <div id="desk"></div>
  <script>
    async function load() {
      const data = await (await fetch('/api/desk')).json();
      document.getElementById('desk').innerHTML = data.map(c => \`
        <div class="card">
          <h3>\${c.id} — \${c.name} (\${c.venue}) · \${c.members.length}/\${c.places} members</h3>
          <strong>Members</strong>
          <table><tr><th>Name</th><th>Phone</th><th>Joined</th></tr>
            \${c.members.map(m => \`<tr><td>\${m.name}</td><td>\${m.phone}</td><td>\${m.joinedAt}</td></tr>\`).join('') || '<tr><td colspan="3">None</td></tr>'}
          </table>
          <br/><strong>Waiting List (oldest first)</strong>
          <table><tr><th>#</th><th>Name</th><th>Phone</th><th>Waiting since</th></tr>
            \${c.waiting.map(w => \`<tr><td>\${w.position}</td><td>\${w.name}</td><td>\${w.phone}</td><td>\${w.since}</td></tr>\`).join('') || '<tr><td colspan="4">Empty</td></tr>'}
          </table>
        </div>
      \`).join('');
    }
    load();
  </script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(PARENT_HTML);
  }
  if (req.method === 'GET' && url.pathname === '/desk') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(DESK_HTML);
  }
  if (req.method === 'GET' && url.pathname === '/api/courses') {
    return sendJson(res, 200, sys.listCourses(url.searchParams.get('phone')));
  }
  if (req.method === 'GET' && url.pathname === '/api/desk') {
    return sendJson(res, 200, sys.deskView());
  }
  if (req.method === 'POST' && url.pathname === '/api/join') {
    const body = await readJson(req);
    const out = sys.joinCourse(body.courseId, body.name, body.phone);
    return sendJson(res, out.status, out);
  }
  if (req.method === 'POST' && url.pathname === '/api/leave') {
    const body = await readJson(req);
    const out = sys.leaveCourse(body.courseId, body.phone);
    return sendJson(res, out.status, out);
  }
  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`Task 5 running at http://localhost:${PORT} (office desk: http://localhost:${PORT}/desk)`);
});
