# Task 5: Batch Booking with a Fair Waiting List

Zero-dependency Node.js 22 (`node:sqlite`, `node:http`, `node:test`) implementation of the certificate requirements in [START-HERE.md](./START-HERE.md).

## Quick Start (3 commands)

```bash
cd task-5
npm test
npm start
```

- **Parent Page:** `http://localhost:3000/` — view courses, free places, join, check waiting position, and leave.
- **Office Desk Page:** `http://localhost:3000/desk` — view all members and the waiting list ordered oldest-first (phones masked).
- **Concurrency Script:** `npm run concurrency` — sends 20 simultaneous joins for the last place in `KB1` (capacity 12).

![App Screenshot1](./Screenshot1-Home.png)
![App Screenshot2](./Screenshot2-Desk.png)



## What Is Guaranteed

- **No double entries:** SQLite partial unique index `one_active_entry_per_person_course` on `(course_id, phone) WHERE status IN ('member', 'waiting')`.
- **Phone deduplication:** Last 10 digits identify one person (`+91 98765 43210` == `098765-43210`).
- **Time-clash check:** Overlapping batches on the same day return `time_clash`; back-to-back batches are allowed.
- **Fair waiting list:** When a member leaves, the longest-waiting person (`ORDER BY joined_at ASC, id ASC`) becomes a member immediately.
- **Concurrency safety:** Every join runs inside a `BEGIN IMMEDIATE` transaction, so 20 simultaneous joins for the last place never exceed capacity.
- **Tests:** 5 automated tests in `test/batches.test.js` covering all rules.
