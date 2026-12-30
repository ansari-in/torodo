# Task 6: Data Recovery, Roles and Restore Drill

> **For your certificate you only need the steps in START-HERE.md.** This file describes the full version. It is optional.

Torodo Internship · Full Stack Development · Task 6 · Level: Capstone · about 34 hours

## The situation

At 14:21 on an ordinary Thursday, 84 bookings disappeared from the Khelbaadi Turfs system (fictional). It was not an attack. Somebody at the desk pressed two buttons. The login was shared, there was no log, and the backup had never been tested.

You have the backup, the list of every change made that day and the owner's five questions.

Bring the data back first. Then build what should have been there from the start: roles that the server enforces, a log that cannot be changed quietly, a deployment that anyone can repeat and a restore that has been practised against the clock.

## What's in the kit

| File | What it is |
| --- | --- |
| `backups/bookings-2026-12-10-0200.sql` | The backup from 02:00 on 10 December 2026, with 920 bookings. |
| `backups/bookings-2026-12-11-0200.sql` | The backup from 02:00 on 11 December 2026. |
| `journal_2026-12-10.csv` | Every change to the bookings on 10 December after the backup, up to 20:00. 297 rows: `at`, `who`, `what`, `booking_id`, `change_json`. |
| `roles.csv` | Who may do what: ten actions for five kinds of people. **Every "no" must be enforced on the server.** 10 rows: `action`, `visitor`, `customer`, `desk`, `venue_manager`, `owner`. |
| `what_happened.md` | The story of the lost bookings and the five things the owner wants. **Read this first.** |
| `internship_report_guide.md` | How to write the internship report and slides your college will ask for, with a section-by-section outline. |

## Steps

1. Read what_happened.md. Try to load both backups into an empty database, and write down what you find.
2. Rebuild 10 December: load the good backup, replay the journal and leave out only the mistake. Check your result for lost and doubled bookings.
3. Write the recovery note for the owner: who, what, when, how many, what it was worth, and what you did about the bookings that were typed again.
4. Choose the app to protect: your booking app from the earlier projects, or a small one you build around this data (list, book, cancel, change price, export).
5. Give every person their own login. Store passwords safely, end sessions after a fair time and stop repeated guessing.
6. Turn roles.csv into one permission function on the server, used by every endpoint. Nothing may depend on hiding a button.
7. Write tests for all ten actions and five roles, sending requests directly to the API. Include "own venue" and "own booking" tricks with someone else's id.
8. Replace deleting with archiving. Ask for a reason, show how many bookings an action touches and allow undo for a short time.
9. Build the activity log: who, what, before, after, when and why. Chain each entry to the one before it with a hash, and write a checker that finds any change or gap.
10. Put the app in containers with a reverse proxy, health checks and settings from the environment. Write it so that a new machine is ready with one command.
11. Automate the backups: nightly, copied to a second place, kept for 14 days, and test-restored by a script that fails loudly on a cut-off file.
12. Hold the drill: ask someone to break your data in a way you do not know, restore it with only your runbook, and time it. Fix what slowed you down and repeat.
13. Write the runbook and a two-page report that answers the owner's five points.
14. Bring your internship report and slides up to date: add a section on this project (what was asked, what you did, the result, what went wrong and what you learned), refresh the introduction and conclusion, and practise the talk. The guide says how the length grows with each project. Follow internship_report_guide.md.

## Deliverables

- Public GitHub repository with the code, tests, container files and a README (no passwords or keys)
- recovered_bookings.csv (the right state at 20:00) and recovery_note.md (one page)
- role_tests with a table that shows all 50 combinations
- log_checker, with a test that changes one old entry and finds it
- backup and restore scripts, with the result of a failed test on the broken backup
- runbook.md and drill_report.md with the times of both drills
- owner_report.pdf (two pages)
- internship_report (PDF or .md) and slides, updated with this project, in the same place as the rest of your work

## How to submit

Put everything in one public GitHub repository. Open the link in a private or incognito window to check that it opens without signing in. Paste the link into the Task 6 box on your Torodo dashboard. Do not upload files to Torodo. A person reviews every submission within 24 hours. If something needs fixing, you'll get specific notes and can resubmit.

## Acceptance criteria

Your reviewer will check:

1. The repository opens without a login, contains no secrets, and one command starts the app on a new machine.
2. The recovered data has 1,040 bookings, with nothing lost or doubled, and all other work of the day kept.
3. The note names the login, the times, the number and the value of the deleted bookings, and does not blame a person without evidence.
4. All 50 combinations in roles.csv are tested on the server, including requests for another person's booking or another venue.
5. The log checker finds an entry that was changed, removed or put in a different order.
6. The backup test fails on the cut-off file and passes on the good one.
7. The second drill restored the data in 30 minutes or less, or the report explains honestly what stopped it.
8. The internship report has a section on this project with its result and an honest account of what went wrong, and the slides cover it in a talk of five to eight minutes.

## Self-check before you submit

- If the database file is copied out, can a reader of the log still trust it?
- What can a desk login do at three in the morning?
- Who would notice if tonight's backup failed?
- Could someone else run your runbook while you are on a train?
- Which of the owner's questions could you not answer fully?

## Tools

Free tools only: your own stack from earlier projects or Node.js with SQLite or PostgreSQL, Docker Desktop (free for personal use) or Podman, Caddy or nginx, Git and a free GitHub account.

---

Data notice: all data is synthetic and created for Torodo. Khelbaadi Turfs, its venues, coaches, customers, phone numbers and every person, number and record in this kit are fictional.
