# Presentation Slides (For Gemini Web PPT Generation)

> Copy and paste the outline below into Gemini web to generate a clean, 8-slide PowerPoint presentation (5-minute talk).

---

### Slide 1 — Title
- **Title:** Full Stack Development Internship Report
- **Subtitle:** Khelbaadi Turfs — Booking, Data Import & Online Payments
- **Name:** Ansari Intesab Aarif (Roll No: 01, MCA)
- **College:** School of Computer Science, KBC North Maharashtra University, Jalgaon
- **Internship:** Torodo by Workora | Intern ID: `TOR-2612-MZTGGF` | 26 Dec – 30 Dec 2026

### Slide 2 — The Company & Problem
- **Organisation:** Khelbaadi Turfs (fictional training company, 3 venues in Indore)
- **Core Problems:**
  - Soft-launch booking bugs (missing slots, wrong peak price, `+91` phone errors)
  - Messy hand-typed CSV register with inconsistent dates & venues
  - Need for secure online payments, webhooks, and refunds

### Slide 3 — Task 1: Onboarding & Kickoff
- **Goal:** Start the Full Stack Development internship at Torodo by Workora
- **Action:** Published an introductory LinkedIn post announcing the internship
- **Outcome:** Set up public GitHub repo `ansari-in/torodo` for all technical tasks

### Slide 4 — Task 2: Booking Engine Bug Fixes
- **Problems Solved:**
  - **C2:** Missing 11 pm slot on Fri–Sat at Vijay Nagar (`src/slots.js`)
  - **C3:** 5 pm billed off-peak instead of peak (`src/pricing.js`: `>` → `>=`)
  - **C5:** `+91` phone numbers rejected (`src/phone.js`)
- **Result:** 3 focused commits; failing tests dropped from **17 → 14** (25/39 passing, 0 regressions)

### Slide 5 — Task 3: Data Import & Day Sheet
- **Goal:** Clean 42 messy register rows, save idempotently in SQLite, build day-sheet UI
- **Result:**
  - **42** register rows → **62** report lines
  - **32 imported** (`₹41,600` value, `₹21,800` paid)
  - Re-running created **0 duplicate rows**
  - Day sheet masks phone numbers to last 4 digits

### Slide 6 — Task 4: Online Payments, Webhooks & Refunds
- **Security & Reliability:**
  - SQLite `UNIQUE` `payment_number` & `event_id` primary key
  - HMAC-SHA256 webhook verification (`401` on invalid signature)
  - Duplicate webhooks ignored safely
  - Refunds capped at paid amount
- **Result:** **5/5** automated tests passing (paid, cancelled, wrong signature, duplicate, refund too large)

### Slide 7 — What Went Wrong & What I Learned
- **Challenges:** Ambiguous CSV dates/times; `timingSafeEqual` buffer length check; checking `lateClose` in logic instead of config
- **Key Takeaways:**
  - Specification-driven debugging
  - Idempotent SQLite pipelines & transactions
  - Webhook security & constant-time signature checks

### Slide 8 — Links & Thank You
- **GitHub Repository:** `https://github.com/ansari-in/torodo`
- **Certificate ID:** `TOR-2612-MZTGGF`
- **Thank You!** Questions?
