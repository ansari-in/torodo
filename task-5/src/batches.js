// Task 5 (Certificate version): Batch Booking with a Fair Waiting List
// Uses Node.js built-in sqlite (node:sqlite). No external packages.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_BATCHES = JSON.parse(readFileSync(new URL('../batches.json', import.meta.url), 'utf8'));

/** Rule 2: last 10 digits identify one person. */
export function normalisePhone(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : null;
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** Rule 3: overlapping days and overlapping times (end == start does NOT overlap). */
export function batchesOverlap(a, b) {
  const daysA = new Set(a.days);
  const sharedDay = b.days.some((d) => daysA.has(d));
  if (!sharedDay) return false;
  return toMinutes(a.starts) < toMinutes(b.ends) && toMinutes(b.starts) < toMinutes(a.ends);
}

export function createBatchSystem({ dbPath = ':memory:', batches = DEFAULT_BATCHES } = {}) {
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS courses (
      id              TEXT PRIMARY KEY,
      name            TEXT NOT NULL,
      venue           TEXT NOT NULL,
      days_json       TEXT NOT NULL,
      starts          TEXT NOT NULL,
      ends            TEXT NOT NULL,
      places          INTEGER NOT NULL CHECK (places > 0),
      monthly_fee_inr INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS people (
      phone TEXT PRIMARY KEY,
      name  TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS entries (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id TEXT NOT NULL REFERENCES courses(id),
      phone     TEXT NOT NULL REFERENCES people(phone),
      status    TEXT NOT NULL CHECK (status IN ('member', 'waiting', 'left')),
      joined_at TEXT NOT NULL
    );
    -- Rule 4: Database guarantees nobody can be active in the same course twice.
    CREATE UNIQUE INDEX IF NOT EXISTS one_active_entry_per_person_course
      ON entries (course_id, phone) WHERE status IN ('member', 'waiting');
  `);

  const insertCourse = db.prepare(`
    INSERT OR IGNORE INTO courses (id, name, venue, days_json, starts, ends, places, monthly_fee_inr)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const b of batches) {
    insertCourse.run(b.id, b.name, b.venue, JSON.stringify(b.days), b.starts, b.ends, b.places, b.monthly_fee_inr);
  }

  const courseMap = new Map(batches.map((b) => [b.id, b]));

  function getCourseRow(courseId) {
    return db.prepare(`SELECT * FROM courses WHERE id = ?`).get(courseId) ?? null;
  }

  /** Step 3 & 4: Join a course. Synchronous transaction prevents race conditions. */
  function joinCourse(courseId, name, rawPhone, nowIso = new Date().toISOString()) {
    const course = getCourseRow(courseId);
    if (!course) return { status: 404, result: 'no_such_course' };

    const phone = normalisePhone(rawPhone);
    if (!phone) return { status: 400, result: 'invalid_phone' };
    const cleanName = String(name ?? '').trim() || `Parent ${phone.slice(-4)}`;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`
        INSERT INTO people (phone, name) VALUES (?, ?)
        ON CONFLICT(phone) DO UPDATE SET name = excluded.name
      `).run(phone, cleanName);

      // Already in this course?
      const existing = db.prepare(`
        SELECT status FROM entries WHERE course_id = ? AND phone = ? AND status IN ('member', 'waiting')
      `).get(courseId, phone);
      if (existing) {
        db.exec('COMMIT');
        return { status: 409, result: 'already_in' };
      }

      // Time clash with another active course?
      const activeCourses = db.prepare(`
        SELECT course_id FROM entries WHERE phone = ? AND status IN ('member', 'waiting')
      `).all(phone);
      const targetMeta = courseMap.get(courseId);
      for (const row of activeCourses) {
        const otherMeta = courseMap.get(row.course_id);
        if (otherMeta && targetMeta && batchesOverlap(targetMeta, otherMeta)) {
          db.exec('COMMIT');
          return { status: 409, result: 'time_clash' };
        }
      }

      const memberCount = db.prepare(`
        SELECT COUNT(*) AS count FROM entries WHERE course_id = ? AND status = 'member'
      `).get(courseId).count;
      const waitingCount = db.prepare(`
        SELECT COUNT(*) AS count FROM entries WHERE course_id = ? AND status = 'waiting'
      `).get(courseId).count;

      if (memberCount < course.places && waitingCount === 0) {
        db.prepare(`
          INSERT INTO entries (course_id, phone, status, joined_at) VALUES (?, ?, 'member', ?)
        `).run(courseId, phone, nowIso);
        db.exec('COMMIT');
        return { status: 201, result: 'member' };
      } else {
        db.prepare(`
          INSERT INTO entries (course_id, phone, status, joined_at) VALUES (?, ?, 'waiting', ?)
        `).run(courseId, phone, nowIso);
        const pos = waitingCount + 1;
        db.exec('COMMIT');
        return { status: 201, result: `waiting_${pos}` };
      }
    } catch (err) {
      db.exec('ROLLBACK');
      if (String(err.message).includes('UNIQUE constraint')) {
        return { status: 409, result: 'already_in' };
      }
      throw err;
    }
  }

  /** Step 5: Leave a course. If a member leaves, promote the first waiting person immediately. */
  function leaveCourse(courseId, rawPhone) {
    const phone = normalisePhone(rawPhone);
    if (!phone) return { status: 400, result: 'invalid_phone' };

    db.exec('BEGIN IMMEDIATE');
    try {
      const entry = db.prepare(`
        SELECT id, status FROM entries WHERE course_id = ? AND phone = ? AND status IN ('member', 'waiting')
      `).get(courseId, phone);
      if (!entry) {
        db.exec('COMMIT');
        return { status: 404, result: 'not_in' };
      }

      db.prepare(`UPDATE entries SET status = 'left' WHERE id = ?`).run(entry.id);

      let promoted = null;
      if (entry.status === 'member') {
        const nextWaiting = db.prepare(`
          SELECT id, phone FROM entries
          WHERE course_id = ? AND status = 'waiting'
          ORDER BY joined_at ASC, id ASC
          LIMIT 1
        `).get(courseId);
        if (nextWaiting) {
          db.prepare(`UPDATE entries SET status = 'member' WHERE id = ?`).run(nextWaiting.id);
          promoted = nextWaiting.phone;
        }
      }

      db.exec('COMMIT');
      return { status: 200, result: 'left', promotedPhone: promoted };
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  /** Parent view: courses, free places, and waiting count. */
  function listCourses(rawPhone = null) {
    const phone = rawPhone ? normalisePhone(rawPhone) : null;
    return db.prepare(`SELECT * FROM courses ORDER BY id ASC`).all().map((c) => {
      const members = db.prepare(`SELECT COUNT(*) AS count FROM entries WHERE course_id = ? AND status = 'member'`).get(c.id).count;
      const waitingList = db.prepare(`
        SELECT phone FROM entries WHERE course_id = ? AND status = 'waiting' ORDER BY joined_at ASC, id ASC
      `).all(c.id);
      let yourStatus = null;
      if (phone) {
        const mine = db.prepare(`SELECT status FROM entries WHERE course_id = ? AND phone = ? AND status IN ('member', 'waiting')`).get(c.id, phone);
        if (mine?.status === 'member') yourStatus = 'member';
        else if (mine?.status === 'waiting') {
          yourStatus = `waiting_${waitingList.findIndex((w) => w.phone === phone) + 1}`;
        }
      }
      return {
        id: c.id,
        name: c.name,
        venue: c.venue,
        days: JSON.parse(c.days_json),
        starts: c.starts,
        ends: c.ends,
        places: c.places,
        freePlaces: Math.max(0, c.places - members),
        members,
        waiting: waitingList.length,
        monthlyFeeInr: c.monthly_fee_inr,
        yourStatus,
      };
    });
  }

  /** Office view: all members and waiting list with timestamps (masked phone). */
  function deskView() {
    return db.prepare(`SELECT * FROM courses ORDER BY id ASC`).all().map((c) => {
      const rows = db.prepare(`
        SELECT e.status, e.joined_at, p.name, p.phone
        FROM entries e JOIN people p ON p.phone = e.phone
        WHERE e.course_id = ? AND e.status IN ('member', 'waiting')
        ORDER BY e.joined_at ASC, e.id ASC
      `).all(c.id);
      const mask = (ph) => `XXXXXX${ph.slice(-4)}`;
      return {
        id: c.id,
        name: c.name,
        venue: c.venue,
        places: c.places,
        members: rows.filter((r) => r.status === 'member').map((r) => ({ name: r.name, phone: mask(r.phone), joinedAt: r.joined_at })),
        waiting: rows.filter((r) => r.status === 'waiting').map((r, i) => ({ position: i + 1, name: r.name, phone: mask(r.phone), since: r.joined_at })),
      };
    });
  }

  return { db, joinCourse, leaveCourse, listCourses, deskView };
}
