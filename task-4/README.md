# Task 4: Online Payments with Webhooks and Refunds

> **For your certificate you only need the steps in START-HERE.md.** This file describes the full version. It is optional.

**Field:** Full Stack Development · **Level:** Capstone · **Time:** about 34 hours
**Organisation:** Khelbaadi Turfs (fictional)

> Data notice: all data is synthetic and created for Torodo. Khelbaadi Turfs and Kaudi Pay are made up. Kaudi Pay is a fake payment gateway that runs on your own computer. No real money, cards, UPI ids or bank accounts are involved anywhere in this task.

---

## The situation

Khelbaadi Turfs (fictional) runs three turf venues in Indore. Customers book online, but they pay at the desk, and about one booking in eight is a no-show. The owner wants customers to **pay online when they book**, through the payment gateway **Kaudi Pay (fictional)**.

A quick version was tried at the Vijay Nagar venue from 30 November to 13 December 2026. It went badly:

- Some customers paid and never got a booking, because the shop only booked when the customer came back to the site.
- Two customers paid for the same slot within a minute of each other.
- Refunds were done by hand on the Kaudi dashboard, and nobody wrote them down.
- At the end, nobody could say whether the money in the bank was right.

Your job has two parts:

1. **Part A: payments.** Build the payment flow properly: create Kaudi orders, check every signature, handle webhooks that arrive late, twice or before the customer is back, book or refund correctly, let customers cancel, and survive a busy or slow gateway. A runner plays 12 real-life scenarios against your app.
2. **Part B: reconciliation.** Compare the pilot's payment records with Kaudi's settlement report, line by line, and tell the owner what to chase.

## What is in this kit

Copy everything inside `starter/` (including the hidden `.github` folder and `.gitattributes`) into a new GitHub repository. The project uses **no npm packages**: only Node.js and its built-in SQLite.

| File or folder | What it is |
| --- | --- |
| `docs/payments-spec.md` | Rules P1-P10: checkout, signatures, webhooks, deciding a payment, refunds, cancelling, the return page, the API. Your specification for Part A. |
| `docs/kaudi-sandbox.md` | The Kaudi Pay sandbox API: orders, payments, refunds, the checkout page, webhooks, signatures and the test controls. |
| `docs/reconciliation-rules.md` | Rules R1-R7 for Part B: the two files, India dates, fees and GST, outcomes, the report and totals. |
| `gateway/server.js`, `gateway/run.js` | The Kaudi Pay sandbox (fictional). Do not change these. |
| `tools/scenarios.js` | The scenario runner: 12 stories, PASS or FAIL each, writes `output/scenarios.txt`. Do not change it. |
| `tools/reconcile.js` | Runs your reconciliation and writes `output/recon-report.csv` and `output/recon-summary.txt`. Do not change it. |
| `src/payments.js` | **To write:** checkout, webhook, return page, booking view and cancelling. |
| `src/gateway-client.js` | The Kaudi client is ready. **To write:** the two signature checks. |
| `src/recon/reconcile.js` | **To write:** `reconcile()` for Part B. |
| `db/migrations/001_create_tables.sql` | `holds` and `bookings`. **You add** `002_....sql` for orders, payments, refunds and webhook events. |
| `src/holds.js`, `src/routes.js`, `src/app.js`, other `src/` files | Holds, slot grid, router, database, clock, config, pages helper. All working. |
| `public/index.html`, `public/app.js` | The booking page with the "Pay now" button. Working. |
| `public/booking.html`, `public/booking.js` | The "Your booking" page. **To write:** showing a booking and the cancel form in `booking.js`. |
| `data/recon/app-payments.csv` | The pilot shop's 112 captured payments and 11 refunds. |
| `data/recon/kaudi-settlements.csv` | Kaudi's settlement report for the pilot: 112 lines, amounts in rupees. |
| `data/recon/sample-*.csv` | A 15-payment sample of both files and its correct report, to check yourself. |
| `data/venues.json`, `data/tariff.json` | Venues, hours and prices. |
| `test/` | 15 provided tests (holds, signatures, reconciliation sample), `helpers.js`, and `my-payments.test.js` for yours. |
| `.github/workflows/test.yml` | GitHub Actions: prints fingerprints of the checker files, runs the tests, the 12 scenarios and the reconciliation, and checks your committed output. |
| `PAYMENTS-NOTES.md` | Template for your notes: flow diagram, migration, decisions, reconciliation actions, desk runbook. |

## What you need (all free)

- **Node.js 22 LTS, version 22.13 or newer** (`node --version`). You do not run `npm install`.
- Git and a free GitHub account, a code editor such as VS Code, and a web browser.

| Command | What it does |
| --- | --- |
| `npm test` | Runs every test in `test/`. |
| `npm run scenarios` | Runs the 12 payment scenarios and writes `output/scenarios.txt`. |
| `npm run reconcile -- --sample` | Reconciles the sample files (compare with `data/recon/sample-expected-report.csv`). |
| `npm run reconcile` | Reconciles the pilot files and writes `output/recon-report.csv` and `output/recon-summary.txt`. |
| `npm run demo` | Starts the shop on http://localhost:3000 **and** the Kaudi sandbox on http://127.0.0.1:4010, with the clock at Thursday 17 Dec 2026, 10:00 am in India. |

## Steps

1. **Set up.** Create a public GitHub repository, copy in `starter/`, run `npm test` (the holds tests pass, the rest fail) and `npm run scenarios` (0/12).
2. **Read the three docs.** Draw the payment flow on paper first: who calls whom, and what happens if the webhook comes first, twice, or late.
3. **Signatures (P3).** Write the two checks in `src/gateway-client.js` until `test/signatures.test.js` passes.
4. **Your migration.** Write `db/migrations/002_....sql`. Let primary keys and unique indexes stop duplicates.
5. **Checkout (P2, P10).** Write `startCheckout`, with retries that reuse the same receipt. Scenarios S10 and S11 test it.
6. **Webhooks, deciding and refunds (P4-P6).** Write one function that decides a payment and use it from the webhook. Then **the return page (P8)**. Work through the scenarios one by one until all 12 pass.
7. **Bookings (P7, P9).** Write `getBooking` and `cancelBooking`, then finish `public/booking.js`.
8. **Try it like a customer.** Run `npm run demo`, book Saturday 19 Dec, VN-C1, 6 pm, pay on the Kaudi page, and save a screenshot of the return page as `docs/screens/return-booked.png`. Open "See or cancel this booking", cancel it, and save `docs/screens/booking-cancelled.png`.
9. **Part B: reconciliation.** Write `reconcile()` until `test/recon-sample.test.js` passes, then run `npm run reconcile`.
10. **Your tests and notes.** Add at least **8** tests to `test/my-payments.test.js`, fill in `PAYMENTS-NOTES.md`, and commit everything, including the files in `output/`.

## Deliverables

A public GitHub repository with:

- your finished code, with a green **tests** run on the latest commit;
- `db/migrations/002_....sql`, your migration;
- `output/scenarios.txt` ending with `SCORE 12/12`;
- `output/recon-report.csv` and `output/recon-summary.txt` from the pilot files;
- `test/my-payments.test.js` with at least 8 of your own tests;
- `docs/screens/return-booked.png` and `docs/screens/booking-cancelled.png`;
- a completed `PAYMENTS-NOTES.md`.

## Also part of this project: Internship report and slides

Write your internship report (1,200 to 1,800 words) and 6 to 8 slides about all your projects so far. Follow internship_report_guide.md: for each project say what was asked, what you did, the result with real numbers, what went wrong and what you learned. Practise the talk twice, and answer the five viva questions of the guide in writing. Many colleges grade an internship on these three things.

- **Hand in:** internship_report (PDF or .md), slides (PDF) and viva_answers.md, in the same place as the rest of your work
- **Your reviewer checks:** The internship report has a section for each project with real numbers and an honest account of what went wrong, the slides fit a five-minute talk, and the viva answers are in your own words.

## How to submit

Submit **one link**: your public GitHub repository, for example `https://github.com/your-name/khelbaadi-payments`. Open it in a private browser window first to check that it is public. Do not upload files anywhere; Torodo only accepts links.

## Acceptance criteria (what the reviewer checks)

1. The repository is public and the latest commit has a green **tests** workflow run. Its "Fingerprint the checker files" step shows the same four fingerprints as the kit, so the sandbox and both runners are unchanged.
2. `output/scenarios.txt` ends with `SCORE 12/12`, and the workflow produced the same file.
3. `output/recon-summary.txt` matches the reviewer's answer key exactly, and three report lines the reviewer picks have the right outcome.
4. `test/my-payments.test.js` has at least 8 real tests, each named after the rule it checks, and the provided tests, `data/` and `001_create_tables.sql` are unchanged.
5. The two screenshots show a booked return page with a `KB-` reference, and a cancelled booking with its refund.
6. `PAYMENTS-NOTES.md` has the flow diagram, the migration explained, an action for every reconciliation outcome other than `MATCHED` (with ids), and the desk runbook.
7. No secrets in the repository: no `.env` file, and keys are read only through `src/config.js` (the fake sandbox defaults there are fine).

## Check yourself before you submit

- Does `npm run reconcile -- --sample` print exactly: `report lines 21`, `MATCHED 9`, `FEE_MISMATCH 2`, `AMOUNT_MISMATCH 1`, `DUPLICATE_IN_SETTLEMENT 1`, `IN_TRANSIT 4`, `MISSING_IN_SETTLEMENT 2`, `NOT_IN_APP 2`, `net settled ₹11,127.08`, `in transit ₹1,644.00`?
- A payment captured at `2026-12-12T19:10:00Z`: on which India date was it captured, and is it in transit or missing?
- What stops a customer from typing `status=captured` into the return URL after a failed payment?
- If the same webhook arrives three times at the same moment, what in your database stops a second booking or a second refund?
- Your first `createOrder` call timed out, but Kaudi made the order anyway. Why does your retry not make a second order?
- Is your repository public, with a green tick on the latest commit?

## Rules for this task

- Do not change `gateway/`, `tools/scenarios.js`, `tools/reconcile.js`, the provided tests, `data/` or `001_create_tables.sql`.
- Do not add npm packages. The workflow does not install any.
- Do not detect the scenario runner or hard-code answers, ids or amounts. The reviewer reads your code, and the runner uses new random keys every time.
- Use only the Kaudi Pay sandbox. Never connect this project to a real payment gateway, and never put real card numbers, UPI ids, bank details or real API keys anywhere in it.

> Data notice: all data is synthetic and created for Torodo. Khelbaadi Turfs (fictional) and Kaudi Pay (fictional) are invented; every id, amount, booking and phone number was generated for this task.
