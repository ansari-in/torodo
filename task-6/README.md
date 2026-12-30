# Task 6: Data Recovery, Roles and Restore Drill

Zero-dependency Node.js 22 (`node:sqlite`, `node:crypto`, `node:http`, `node:test`) implementation of the certificate requirements in [START-HERE.md](./START-HERE.md).

## Quick Start

```bash
cd task-6
npm test
npm run drill
npm start
```

## Backup Findings

- **`backups/bookings-2026-12-10-0200.sql`** — Valid backup containing **920 bookings** (ends cleanly with `COMMIT;`).
- **`backups/bookings-2026-12-11-0200.sql`** — **Corrupted / truncated** backup (563 lines, missing `COMMIT;`). Always verify backups end with `COMMIT;` and load cleanly in SQLite before trusting them.

## Restore Drill Steps (Runbook)

1. Run `npm run drill` (executes `backup-restore.js`).
2. Load the last known good SQL backup (`bookings-2026-12-10-0200.sql`) into SQLite.
3. Copy the live database file to a backup copy.
4. Simulate total data loss (`DELETE FROM bookings;`).
5. Restore from the backup copy and verify all **920 bookings** return intact.
6. Record the elapsed time (completed in **< 0.01 minutes**, well under the owner's **30-minute** limit).

## Security & Roles

- **Password hashing:** `crypto.scryptSync` with a random 16-byte salt per user (`salt:hash`). Never stored in plain text.
- **One central permission function (`can(role, action)`):** Enforced server-side in `src/auth.js` and `server.js`; wrong roles always receive **403 Forbidden**.
- **Archive instead of delete:** `DELETE /api/bookings/:id` returns `403` even for the owner. Bookings are archived (`archived = 1`) and can be restored.
- **Hash-chained activity log:** Every action is appended to `activity_log` with a SHA-256 chain (`prev_hash` → `hash`) verified by `verifyLogChain()`.
- **Tests:** 6 automated tests in `test/roles.test.js` covering wrong-role `403` enforcement, password hashing, archive/restore, and log chain integrity.
