# Task 3: Data Import and Front-Desk Day Sheet

## Summary

To run the import, use `npm run import -- data/register-sample.csv --db=sample.db --fresh` inside `task-3/`, and to open the front-desk day sheet, run `npm run demo` and visit `http://localhost:3000/desk.html?venue=VN&date=2026-12-19`. The sample file `data/register-sample.csv` has 42 hand-typed rows with dates written in multiple styles (`19/12/2026`, `19/12/26`, `19-12-2026`, `2026-12-19`, `19 Dec`, `Dec 19`, `21-Dec-26`) and venues written in multiple styles (`VN`, `Vijay Nagar`, `RAU`, `Rau`, `PL`, `Palasia`). The importer normalises every valid venue to a canonical pitch id (`VN-C1`, `VN-C2`, `RAU-C1`, `RAU-F1`, `PL-F1`), every date to `YYYY-MM-DD`, and every phone number to 10 digits before saving into the SQLite `bookings` table. Unreadable rows (bad dates, bad times, unknown pitches, missing/invalid phones) are never guessed and are written to `output/register-sample-report.csv` with their reason. Out of 62 expanded report lines from the 42 register rows, 32 slots were cleanly imported (`IMPORTED 32`, total value `₹41,600`, paid before import `₹21,800`), while the remaining lines were classified as `DUPLICATE 3`, `CONFLICT_ONLINE 4`, `CONFLICT_REGISTER 2`, `PAST 4`, `CLOSED 4`, `CANCELLED 2`, `BAD_DATE 3`, `BAD_TIME 3`, `UNKNOWN_PITCH 3`, and `NEEDS_PHONE 2`. Running the import a second time without `--fresh` produces the exact same counts with zero duplicate rows in the database. The front-desk day sheet loads bookings for any venue and date sorted by time, displays only the last 4 digits of each phone number, and supports check-in (`Arrived` / `No-show` / `Undo`) and desk payments.

## Sample Import Output

```text
Khelbaadi register import
register rows 42
report lines 62
IMPORTED 32
DUPLICATE 3
CONFLICT_ONLINE 4
CONFLICT_REGISTER 2
PAST 4
CLOSED 4
CANCELLED 2
BAD_DATE 3
BAD_TIME 3
UNKNOWN_PITCH 3
NEEDS_PHONE 2
imported value ₹41,600
paid before import ₹21,800
```
