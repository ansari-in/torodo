// Step 7: Backup & Restore Drill script.
// 1. Loads backups/bookings-2026-12-10-0200.sql (good backup)
// 2. Checks backups/bookings-2026-12-11-0200.sql (detects truncated/corrupt backup)
// 3. Copies the database to a backup file
// 4. Deletes all bookings on purpose
// 5. Restores from the backup copy and prints elapsed time
import { readFileSync, copyFileSync, unlinkSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const GOOD_SQL = new URL('./backups/bookings-2026-12-10-0200.sql', import.meta.url);
const BAD_SQL = new URL('./backups/bookings-2026-12-11-0200.sql', import.meta.url);

function testSqlBackup(url, label) {
  const sql = readFileSync(url, 'utf8');
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(sql);
    const count = db.prepare('SELECT COUNT(*) AS count FROM bookings').get().count;
    console.log(`[PASS] ${label}: loaded ${count} bookings`);
    return { ok: true, count };
  } catch (err) {
    console.log(`[FAIL] ${label}: ${err.message}`);
    return { ok: false, error: err.message };
  }
}

console.log('--- Checking Provided Backups ---');
const goodCheck = testSqlBackup(GOOD_SQL, 'bookings-2026-12-10-0200.sql');
const badSql = readFileSync(BAD_SQL, 'utf8');
if (!badSql.trim().endsWith('COMMIT;')) {
  console.log('[FAIL] bookings-2026-12-11-0200.sql: file is truncated (missing COMMIT;)');
} else {
  testSqlBackup(BAD_SQL, 'bookings-2026-12-11-0200.sql');
}

console.log('\n--- Running Timed Restore Drill ---');
const livePath = 'drill-live.db';
const backupPath = 'drill-backup.db';
for (const p of [livePath, backupPath]) {
  if (existsSync(p)) unlinkSync(p);
}

const t0 = performance.now();
const live = new DatabaseSync(livePath);
live.exec(readFileSync(GOOD_SQL, 'utf8'));
const beforeCount = live.prepare('SELECT COUNT(*) AS count FROM bookings').get().count;
live.close();

// 1. Copy database as backup
copyFileSync(livePath, backupPath);

// 2. Delete all bookings on purpose
const broken = new DatabaseSync(livePath);
broken.exec('DELETE FROM bookings;');
const afterDeleteCount = broken.prepare('SELECT COUNT(*) AS count FROM bookings').get().count;
broken.close();

// 3. Restore from backup copy
copyFileSync(backupPath, livePath);
const restored = new DatabaseSync(livePath);
const restoredCount = restored.prepare('SELECT COUNT(*) AS count FROM bookings').get().count;
restored.close();

const elapsedMs = performance.now() - t0;
const elapsedMin = (elapsedMs / 60000).toFixed(4);

console.log(`Before delete:  ${beforeCount} bookings`);
console.log(`After delete:   ${afterDeleteCount} bookings`);
console.log(`After restore:  ${restoredCount} bookings`);
console.log(`Elapsed time:   ${elapsedMs.toFixed(1)} ms (${elapsedMin} minutes — limit is 30 minutes)`);

// Clean up temporary drill files
for (const p of [livePath, backupPath]) {
  if (existsSync(p)) unlinkSync(p);
}

if (!goodCheck.ok || restoredCount !== beforeCount) {
  process.exitCode = 1;
}
