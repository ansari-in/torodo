# Bug log — Task 2: Booking Engine Bug Fixes

Write one row per bug you fixed. A "bug" is one root cause; one complaint can point to two bugs,
and two complaints can point to the same bug.

| # | Complaint(s) | Symptom (what people saw) | Root cause (file, function, why it was wrong) | Fix | Test that proves it |
| --- | --- | --- | --- | --- | --- |
| 1 | C2 | On Fridays and Saturdays at Vijay Nagar (`VN-C1`, `VN-C2`), the 11 pm (`23:00-24:00`) slot did not appear on the booking page even though the venue is open until midnight. | `src/slots.js`, `openHours(pitch, date)`: always read `venue.closes` (`"23:00"`) and ignored `venue.lateClose` (`{ days: ["Fri", "Sat"], closes: "24:00" }`). | Check `venue.lateClose?.days.includes(day)` and use `venue.lateClose.closes` on late-close days. | `test/slots.test.js`: "VN-C1 on a Saturday also has the late 23:00 slot" |
| 2 | C3 | A Thursday 5 pm (`17:00`) box cricket slot was charged Rs 800 (off-peak) instead of Rs 1,400 (peak). | `src/pricing.js`, `priceFor(pitch, date, hour)`: used `if (hour > 17)` instead of `if (hour >= 17)`, so the 17:00 hour fell into off-peak. | Changed `if (hour > 17)` to `if (hour >= 17)`. | `test/pricing.test.js`: "weekday box cricket: off-peak before 17:00, peak from 17:00" |
| 3 | C5 | Typing a valid Indian mobile number with `+91` (or hyphens / leading `91` / `0`) failed with `"Please give a valid 10-digit Indian mobile number"`. | `src/phone.js`, `normalisePhone(raw)`: only stripped spaces (`raw.replace(/ /g, '')`) and did not strip hyphens or leading `+91`, `91` (12 digits), or `0` (11 digits). | Strip spaces and hyphens, then strip leading `+91`, or `91` when length is 12, or `0` when length is 11, before validating `/^[6-9]\d{9}$/`. | `test/holds.test.js`: "one phone number may hold at most 2 slots at a time, however it is written" |

## Test counts

- **Before fixes:** 39 tests total — 22 passing, **17 failing**
- **After fixes (C2, C3, C5):** 39 tests total — 25 passing, **14 failing** (no new test failures)

## One thing I learned

Reading the specification (`docs/booking-rules.md`) alongside the complaints made it straightforward to spot exact boundary and config mismatches (`>` vs `>=`, ignoring `lateClose`, and incomplete phone normalisation). Making one focused commit per bug with `npm test` verification keeps the git history easy to review.
