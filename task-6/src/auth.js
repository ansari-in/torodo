// Task 6 (Certificate version): Roles, Hashed Passwords, Archive (no delete), & Activity Log
// Uses Node.js built-in node:sqlite and node:crypto. No external packages.
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

/** Password hashing with scrypt + random 16-byte salt (never plain text). */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (typeof stored !== 'string' || !stored.includes(':')) return false;
  const [salt, expectedHex] = stored.split(':');
  const actual = crypto.scryptSync(password, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

/** Step 4: One central permission function based on roles.csv (customer, desk, owner). */
const PERMISSIONS = {
  view_free_slots: new Set(['customer', 'desk', 'owner']),
  book_slot: new Set(['customer', 'desk', 'owner']),
  cancel_booking: new Set(['customer', 'desk', 'owner']),
  change_price: new Set(['owner']),
  export_bookings: new Set(['owner']),
  view_activity_log: new Set(['owner']),
  manage_staff: new Set(['owner']),
  restore_backup: new Set(['owner']),
  delete_forever: new Set([]), // Nobody may hard-delete a booking!
};

export function can(role, action) {
  return Boolean(PERMISSIONS[action]?.has(role));
}

export function createRecoveryApp({ dbPath = ':memory:' } = {}) {
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      username      TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role          TEXT NOT NULL CHECK (role IN ('customer', 'desk', 'owner'))
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token      TEXT PRIMARY KEY,
      username   TEXT NOT NULL REFERENCES users(username),
      role       TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS bookings (
      id         INTEGER PRIMARY KEY,
      venue      TEXT NOT NULL,
      pitch      TEXT NOT NULL,
      date       TEXT NOT NULL,
      hour       INTEGER NOT NULL,
      customer   TEXT NOT NULL,
      phone      TEXT NOT NULL,
      amount_inr INTEGER NOT NULL,
      status     TEXT NOT NULL,
      made_by    TEXT NOT NULL,
      archived   INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS activity_log (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      at        TEXT NOT NULL,
      who       TEXT NOT NULL,
      action    TEXT NOT NULL,
      target_id TEXT NOT NULL,
      detail    TEXT NOT NULL,
      prev_hash TEXT NOT NULL,
      hash      TEXT NOT NULL
    );
  `);

  function addUser(username, password, role) {
    const pwHash = hashPassword(password);
    db.prepare(`INSERT OR IGNORE INTO users (username, password_hash, role) VALUES (?, ?, ?)`).run(username, pwHash, role);
  }

  function login(username, password) {
    const user = db.prepare(`SELECT * FROM users WHERE username = ?`).get(username);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return { status: 401, body: { error: 'Invalid username or password' } };
    }
    const token = crypto.randomBytes(24).toString('hex');
    db.prepare(`INSERT INTO sessions (token, username, role, created_at) VALUES (?, ?, ?, ?)`).run(
      token, user.username, user.role, new Date().toISOString(),
    );
    return { status: 200, body: { token, username: user.username, role: user.role } };
  }

  function logout(token) {
    db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
    return { status: 200, body: { ok: true } };
  }

  function getSession(token) {
    if (!token) return null;
    return db.prepare(`SELECT * FROM sessions WHERE token = ?`).get(token) ?? null;
  }

  function logActivity(who, action, targetId, detail = '') {
    const prev = db.prepare(`SELECT hash FROM activity_log ORDER BY id DESC LIMIT 1`).get();
    const prevHash = prev ? prev.hash : 'GENESIS';
    const at = new Date().toISOString();
    const hash = crypto.createHash('sha256')
      .update(`${prevHash}|${at}|${who}|${action}|${targetId}|${detail}`)
      .digest('hex');
    db.prepare(`
      INSERT INTO activity_log (at, who, action, target_id, detail, prev_hash, hash)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(at, who, action, String(targetId), detail, prevHash, hash);
  }

  function verifyLogChain() {
    const rows = db.prepare(`SELECT * FROM activity_log ORDER BY id ASC`).all();
    let expectedPrev = 'GENESIS';
    for (const r of rows) {
      if (r.prev_hash !== expectedPrev) return { ok: false, brokenAtId: r.id };
      const computed = crypto.createHash('sha256')
        .update(`${r.prev_hash}|${r.at}|${r.who}|${r.action}|${r.target_id}|${r.detail}`)
        .digest('hex');
      if (computed !== r.hash) return { ok: false, brokenAtId: r.id };
      expectedPrev = r.hash;
    }
    return { ok: true, count: rows.length };
  }

  function requirePerm(token, action) {
    const session = getSession(token);
    if (!session) return { error: { status: 401, body: { error: 'Login required' } } };
    if (!can(session.role, action)) {
      return { error: { status: 403, body: { error: `Forbidden: role '${session.role}' cannot '${action}'` } } };
    }
    return { session };
  }

  /** Step 5: Archive instead of hard-deleting. */
  function archiveBooking(token, bookingId, reason = '') {
    const auth = requirePerm(token, 'cancel_booking');
    if (auth.error) return auth.error;
    const row = db.prepare(`SELECT * FROM bookings WHERE id = ?`).get(Number(bookingId));
    if (!row) return { status: 404, body: { error: 'Booking not found' } };
    db.prepare(`UPDATE bookings SET archived = 1, status = 'archived' WHERE id = ?`).run(row.id);
    logActivity(auth.session.username, 'archive_booking', row.id, reason);
    return { status: 200, body: { archived: true, id: row.id } };
  }

  function restoreBooking(token, bookingId) {
    const auth = requirePerm(token, 'restore_backup');
    if (auth.error) return auth.error;
    const row = db.prepare(`SELECT * FROM bookings WHERE id = ?`).get(Number(bookingId));
    if (!row) return { status: 404, body: { error: 'Booking not found' } };
    db.prepare(`UPDATE bookings SET archived = 0, status = 'confirmed' WHERE id = ?`).run(row.id);
    logActivity(auth.session.username, 'restore_booking', row.id, 'unarchived');
    return { status: 200, body: { archived: false, id: row.id } };
  }

  function changePrice(token, bookingId, newAmountInr) {
    const auth = requirePerm(token, 'change_price');
    if (auth.error) return auth.error;
    db.prepare(`UPDATE bookings SET amount_inr = ? WHERE id = ?`).run(Number(newAmountInr), Number(bookingId));
    logActivity(auth.session.username, 'change_price', bookingId, `amount=${newAmountInr}`);
    return { status: 200, body: { id: Number(bookingId), amount_inr: Number(newAmountInr) } };
  }

  function exportBookings(token) {
    const auth = requirePerm(token, 'export_bookings');
    if (auth.error) return auth.error;
    const rows = db.prepare(`SELECT * FROM bookings WHERE archived = 0 ORDER BY id ASC`).all();
    logActivity(auth.session.username, 'export_bookings', 'all', `count=${rows.length}`);
    return { status: 200, body: { count: rows.length, bookings: rows } };
  }

  function getActivityLog(token) {
    const auth = requirePerm(token, 'view_activity_log');
    if (auth.error) return auth.error;
    const rows = db.prepare(`SELECT * FROM activity_log ORDER BY id ASC`).all();
    return { status: 200, body: { chain: verifyLogChain(), entries: rows } };
  }

  function deleteForever(token) {
    const auth = requirePerm(token, 'delete_forever');
    return auth.error; // Always 401 or 403
  }

  function manageStaff(token, username, password, role) {
    const auth = requirePerm(token, 'manage_staff');
    if (auth.error) return auth.error;
    addUser(username, password, role);
    logActivity(auth.session.username, 'add_staff', username, `role=${role}`);
    return { status: 201, body: { username, role } };
  }

  return {
    db, addUser, login, logout, getSession, logActivity, verifyLogChain,
    archiveBooking, restoreBooking, changePrice, exportBookings, getActivityLog,
    deleteForever, manageStaff,
  };
}
