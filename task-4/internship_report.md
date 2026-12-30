# Internship Report

## 1. Cover Page

- **Title:** Full Stack Development Virtual Internship Report
- **Student Name:** Ansari Intesab Aarif
- **Roll Number:** 01
- **Course:** MCA (Master of Computer Applications)
- **College:** School of Computer Science, Kavayitri Bahinabai Chaudhari North Maharashtra University, Jalgaon
- **Internship Field:** Full Stack Development
- **Internship ID:** TOR-2612-MZTGGF
- **Organisation:** Torodo by Workora (https://torodo.in/)
- **Internship Duration:** 26/12/2026 to 30/12/2026

---

## 2. Introduction

This report documents my online Full Stack Development internship with Torodo by Workora, completed between 26 December 2026 and 30 December 2026. The internship was conducted fully online and structured around practical, task-based engineering assignments reviewed through public GitHub repositories. All projects used a fictional training organisation called **Khelbaadi Turfs**, a turf-booking business with three venues in Indore (Vijay Nagar, Rau, and Palasia). Every customer name, phone number, booking, and payment record used in the tasks was synthetic and created solely for learning.

Instead of passive lectures, each task required reading real-style specifications, inspecting existing Node.js and SQLite code, fixing bugs or building features, verifying behaviour with automated tests, and maintaining clear documentation. All four tasks were developed locally using Node.js 22 with its built-in SQLite module (`node:sqlite`), Git, and GitHub.

---

## 3. Projects

### 3.1 Task 1: Internship Onboarding & LinkedIn Post

For the first task, I set up my internship profile, reviewed the Full Stack Development roadmap, and published an introductory post on LinkedIn announcing the start of my internship at Torodo by Workora. This established my public learning trail before moving into the hands-on engineering tasks.

---

### 3.2 Task 2: Booking Engine Bug Fixes

**What was asked:** Khelbaadi Turfs ran a soft launch of its online booking website and received customer complaints. For the certificate track, I needed to read complaints **C2**, **C3**, and **C5** in `docs/complaints.md`, match them against `docs/booking-rules.md`, fix each bug in its own commit, re-run the test suite, and document the root causes in `BUGLOG.md`.

**What I did:** First, I ran `npm test` in `task-2/` to capture the baseline: out of 39 tests, 22 passed and 17 failed. Then I inspected `src/slots.js`, `src/pricing.js`, and `src/phone.js`.
- For **C2** (missing 11 pm slot on Fridays and Saturdays at Vijay Nagar), `openHours()` in `src/slots.js` ignored `venue.lateClose`. I updated it to check `venue.lateClose?.days.includes(day)` and use `lateClose.closes` (`24:00`).
- For **C3** (wrong price at 5 pm), `priceFor()` in `src/pricing.js` used `if (hour > 17)` instead of `if (hour >= 17)`, causing the 17:00 slot to be charged off-peak (₹800) instead of peak (₹1,400). I corrected the boundary condition.
- For **C5** (phone numbers with `+91` rejected), `normalisePhone()` in `src/phone.js` only stripped spaces. I updated it to strip spaces and hyphens, then strip leading `+91`, `91` (12 digits), or `0` (11 digits) before validating `/^[6-9]\d{9}$/`.

**Result:** Each fix was committed separately (`5a6297a`, `e6b811a`, `48e1ecc`). Re-running `npm test` reduced failures from **17 to 14** (25 passing, 39 total) with zero regressions.

**What went wrong and how I fixed it:** Initially, I looked at `src/venues.js` for the late-closing bug, but the data was already loaded correctly from `data/venues.json`; the bug was strictly in `openHours()` inside `src/slots.js`. Reading the specification side by side with the tests quickly isolated the exact line.

**Link:** `https://github.com/ansari-in/torodo/tree/main/task-2`

---

### 3.3 Task 3: Data Import and Front-Desk Day Sheet

**What was asked:** Before moving off a shared spreadsheet, Khelbaadi Turfs needed a program to read `data/register-sample.csv` (42 hand-typed rows with inconsistent dates, times, venues, and phone numbers), normalise valid rows, isolate unreadable rows without guessing, save clean bookings into SQLite without duplicates on re-run, and display them on a front-desk day sheet web page.

**What I did:** I implemented the six parsers in `src/register/parse.js` (`parseDate`, `parseTimeRange`, `parsePitch`, `isCancelled`, `parseRecurrence`, `parsePaid`), the transactional importer in `src/register/importer.js`, the masked API in `src/desk.js`, and the browser UI in `public/desk.js`. Dates were normalised to `YYYY-MM-DD`, venues/courts to canonical pitch IDs (`VN-C1`, `VN-C2`, `RAU-C1`, `RAU-F1`, `PL-F1`), and full phone numbers were masked to their last 4 digits on the day sheet.

**Result:** Running `npm run import -- data/register-sample.csv --db=sample.db --fresh` produced **62 report lines** from **42 register rows**: `IMPORTED 32` (total value `₹41,600`, paid before import `₹21,800`), `DUPLICATE 3`, `CONFLICT_ONLINE 4`, `CONFLICT_REGISTER 2`, `PAST 4`, `CLOSED 4`, `CANCELLED 2`, `BAD_DATE 3`, `BAD_TIME 3`, `UNKNOWN_PITCH 3`, and `NEEDS_PHONE 2`. Running the command a second time without `--fresh` produced identical counts and added **zero duplicate rows**. All outputs were committed in `task-3/output/` and documented in `IMPORT-NOTES.md` (`5c806ca`).

**What went wrong and how I fixed it:** The raw CSV mixed date styles (`19/12/2026`, `19 Dec`, `Dec 19`, `21-Dec-26`) and ambiguous times (`11-12 am`). Rather than guessing, I enforced strict validation so unreadable cells were written to the report CSV with explicit reasons.

**Link:** `https://github.com/ansari-in/torodo/tree/main/task-3`

---

### 3.4 Task 4: Online Payments with Webhooks and Refunds

**What was asked:** To reduce no-shows, Khelbaadi Turfs needed an online payment flow using a mock payment gateway (no real money). Requirements included a payment flow diagram, a SQLite table with a unique payment number, a webhook endpoint verified with HMAC-SHA256, duplicate webhook handling (idempotency), refund validation so refunds never exceed the paid amount, and five automated tests.

**What I did:** I built `task-4/simple-payments.js` using Node.js built-in `node:sqlite` and `node:crypto`. I created two tables: `simple_payments` (with `payment_number TEXT NOT NULL UNIQUE`) and `simple_webhook_events` (with `event_id TEXT PRIMARY KEY`). Webhook signatures are verified with `crypto.timingSafeEqual` over the HMAC-SHA256 digest of the raw body. Refunds check `refundPaise <= amount_paise - refunded_paise`. I wrote five unit tests in `task-4/test/certificate-payments.test.js` covering: paid, cancelled, wrong signature, duplicate message, and refund too large. I also documented the sequence diagram in `task-4/PAYMENTS-NOTES.md`.

**Result:** All **5/5** tests pass cleanly with zero external dependencies. Invalid signatures return `401` and leave the database unchanged, duplicate webhooks return `200` with `duplicate: true` and keep one payment row, and over-refunds return `400`.

**What went wrong and how I fixed it:** Designing webhook verification required remembering to compare signatures in constant time (`timingSafeEqual`) and check buffer lengths first to avoid throwing a `RangeError` when a bad signature has a different length.

**Link:** `https://github.com/ansari-in/torodo/tree/main/task-4`

---

## 4. What I Learned

During this internship I strengthened three practical engineering skills:
1. **Specification-driven debugging:** Comparing complaints directly against `booking-rules.md` helped me fix exact edge cases like `hour > 17` vs `hour >= 17` in `src/pricing.js`.
2. **Idempotent data pipelines:** Using SQLite transactions and unique keys (`event_id`, `payment_number`, `slot_id`) ensured re-running the CSV import or receiving a webhook twice never corrupts state.
3. **Payment security basics:** Verifying HMAC-SHA256 webhook signatures in constant time and rejecting unverified state changes taught me why payment status must never be trusted from the browser redirect alone.

---

## 5. How It Connects to My Course (MCA)

These tasks connected directly to core MCA subjects:
- **Database Management Systems (DBMS):** Used SQLite schemas, `PRIMARY KEY`, `UNIQUE` constraints, `CHECK` constraints, and transactions (`BEGIN` / `COMMIT` / `ROLLBACK`) to protect data integrity.
- **Software Engineering:** Applied requirement analysis, modular code organisation, unit testing with `node:test`, and atomic Git commits.
- **Information & Network Security:** Implemented HMAC-SHA256 message authentication and timing-safe comparison for webhook verification.

---

## 6. Conclusion

This internship gave me hands-on experience building reliable backend logic with Node.js, SQLite, and automated tests without relying on heavy external frameworks. If I were to repeat these projects, I would complete the optional full-scope challenges too—including the remaining time-zone bugs in Task 2 and the full 12-scenario gateway runner in Task 4. Next, I plan to deepen my skills in full-stack deployment, automated CI workflows, and building production-ready web interfaces.

---

## 7. Attachments

- Torodo Internship Certificate (ID: `TOR-2612-MZTGGF`) — to be attached once issued.
- Torodo College Report — to be attached once issued.
- Public GitHub Repository: `https://github.com/ansari-in/torodo`
