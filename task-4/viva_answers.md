# Viva Answers — Full Stack Development Internship (Torodo)

**Student:** Ansari Intesab Aarif (Roll No: 01, MCA)  
**Intern ID:** TOR-2612-MZTGGF

---

### 1. Why did you choose this method and not another one?
I used Node.js 22 with its built-in `node:sqlite` and `node:crypto` modules because the starter kits required zero external npm packages. Keeping the code dependency-free made it fast to run, easy to inspect, and guaranteed it would work identically in testing and CI environments.

### 2. How do you know your result is right?
For **Task 2**, I ran `npm test` before and after my edits and saw failing tests drop from **17 to 14** (25 passing out of 39) with no new failures. For **Task 3**, I ran the importer twice on `register-sample.csv` and verified both runs produced identical counts (`IMPORTED 32`, 62 report lines) with zero duplicate rows. For **Task 4**, I wrote five automated tests covering paid, cancelled, wrong signature (`401`), duplicate webhook delivery, and over-refund rejection (`400`), and all 5 passed.

### 3. What was the hardest problem, and how did you solve it?
The trickiest part was handling messy, ambiguous real-world input in **Task 3**—for example, dates written in seven different styles (`19/12/2026`, `19 Dec`, `Dec 19`, `21-Dec-26`) and incomplete or invalid records. I solved it by writing focused parser functions that normalise only unambiguous formats and return `null` for anything invalid, so the importer logs unreadable rows into the report CSV instead of guessing.

### 4. What would change if the data were ten times bigger, or wrong in some places?
If the data were ten times bigger, I would keep database writes batched inside a single transaction (which I already do), add indexes on frequently queried columns like `(date, pitch_id)`, and stream the CSV instead of loading it all into memory at once. If more rows were wrong, the importer would still be safe because every row is validated before insertion, and invalid rows are isolated in the report with clear error reasons.

### 5. Which part did you do without any help?
I reviewed all specifications (`START-HERE.md`, `docs/complaints.md`, `docs/booking-rules.md`, and `internship_report_guide.md`), provided my personal details and repository setup, pushed my work to GitHub (`ansari-in/torodo`), and used AI assistance to help draft code edits, run tests, and structure documentation. I verified the outputs, test counts, and commit history myself.
