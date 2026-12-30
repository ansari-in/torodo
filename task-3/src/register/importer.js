// Imports the desk register into the bookings table. Rules: docs/register-import-rules.md.
import { clock } from '../clock.js';
import { parseCsv } from '../csv.js';
import { weekdayOf } from '../ist.js';
import { priceFor } from '../tariff.js';
import { getPitch, makeSlotId, openHoursOf } from '../venues.js';
import { isCancelled, normalisePhone, parseDate, parsePaid, parsePitch, parseRecurrence, parseTimeRange } from './parse.js';

export const GO_LIVE = '2026-12-15';
export const OUTCOMES = ['IMPORTED', 'DUPLICATE', 'CONFLICT_ONLINE', 'CONFLICT_REGISTER', 'PAST', 'CLOSED',
  'CANCELLED', 'BAD_DATE', 'BAD_TIME', 'UNKNOWN_PITCH', 'NEEDS_PHONE'];

/** Booking reference for a slot imported from a register row: RG-0412-20261219-18 (rule 4.5). */
export function refFor(rowNo, slotId) {
  const m = /^(.+)-(\d{4})-(\d{2})-(\d{2})-(\d{2})$/.exec(slotId);
  return `RG-${String(rowNo).padStart(4, '0')}-${m[2]}${m[3]}${m[4]}-${m[5]}`;
}

/** '2026-12-31' plus 1 day -> '2027-01-01'. */
export function addDays(date, n) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function importRegister(db, csvText) {
  const rows = parseCsv(csvText).map((r) => ({ ...r, rowNo: Number(r.row_no) }));
  // Sort by entered_at ascending, then row_no ascending (rule 4.1)
  rows.sort((a, b) => {
    const cmp = String(a.entered_at || '').localeCompare(String(b.entered_at || ''));
    return cmp !== 0 ? cmp : a.rowNo - b.rowNo;
  });

  const report = [];
  const existing = db.prepare(`SELECT slot_id, ref, phone, source, register_row FROM bookings WHERE status = 'booked'`).all();
  const bySlot = new Map(existing.map((e) => [e.slot_id, e]));

  const insertStmt = db.prepare(`
    INSERT INTO bookings (ref, slot_id, pitch_id, date, hour, customer_name, phone, amount_paise, paid_paise, source, register_row, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'register', ?, 'booked', ?)
  `);

  db.exec('BEGIN');
  try {
    const now = clock.now();
    for (const row of rows) {
      const rowNo = row.rowNo;
      if (isCancelled(row.notes)) {
        report.push({ rowNo, slotId: '', outcome: 'CANCELLED', bookingRef: '', note: row.notes || 'cancelled' });
        continue;
      }
      const startDate = parseDate(row.date);
      if (!startDate) {
        report.push({ rowNo, slotId: '', outcome: 'BAD_DATE', bookingRef: '', note: `Unreadable date: ${row.date}` });
        continue;
      }
      const hours = parseTimeRange(row.time);
      if (!hours) {
        report.push({ rowNo, slotId: '', outcome: 'BAD_TIME', bookingRef: '', note: `Unreadable time: ${row.time}` });
        continue;
      }
      const pitchId = parsePitch(row.venue, row.court);
      if (!pitchId) {
        report.push({ rowNo, slotId: '', outcome: 'UNKNOWN_PITCH', bookingRef: '', note: `Unknown venue/court: ${row.venue} / ${row.court}` });
        continue;
      }
      const phone = normalisePhone(row.phone);
      if (!phone) {
        report.push({ rowNo, slotId: '', outcome: 'NEEDS_PHONE', bookingRef: '', note: `Invalid phone: ${row.phone}` });
        continue;
      }
      const rec = parseRecurrence(row.notes);
      if (rec === 'BAD') {
        report.push({ rowNo, slotId: '', outcome: 'BAD_DATE', bookingRef: '', note: `Unreadable repeat rule: ${row.notes}` });
        continue;
      }

      const dates = [];
      if (rec) {
        for (let d = startDate; d <= rec.until; d = addDays(d, 1)) {
          if (rec.days.includes(weekdayOf(d))) dates.push(d);
        }
      } else {
        dates.push(startDate);
      }

      const pitch = getPitch(pitchId);
      const paidInfo = parsePaid(row.paid);
      let remainingAdvance = paidInfo.kind === 'advance' ? paidInfo.paise : 0;

      for (const date of dates) {
        const openHours = new Set(openHoursOf(pitch.venue, date));
        for (const hour of hours) {
          const slotId = makeSlotId(pitchId, date, hour);
          if (date < GO_LIVE) {
            report.push({ rowNo, slotId, outcome: 'PAST', bookingRef: '', note: '' });
            continue;
          }
          if (!openHours.has(hour)) {
            report.push({ rowNo, slotId, outcome: 'CLOSED', bookingRef: '', note: '' });
            continue;
          }
          const holder = bySlot.get(slotId);
          if (holder) {
            if (holder.source === 'register' && holder.register_row === rowNo) {
              report.push({ rowNo, slotId, outcome: 'IMPORTED', bookingRef: holder.ref, note: 'already imported' });
            } else if (holder.phone === phone) {
              report.push({ rowNo, slotId, outcome: 'DUPLICATE', bookingRef: holder.ref, note: `matches ${holder.ref}` });
            } else if (holder.source === 'online') {
              report.push({ rowNo, slotId, outcome: 'CONFLICT_ONLINE', bookingRef: holder.ref, note: `online ${holder.ref}` });
            } else {
              report.push({ rowNo, slotId, outcome: 'CONFLICT_REGISTER', bookingRef: holder.ref, note: `register ${holder.ref}` });
            }
            continue;
          }

          const amountPaise = priceFor(pitchId, date, hour);
          let paidPaise = 0;
          if (paidInfo.kind === 'full') paidPaise = amountPaise;
          else if (paidInfo.kind === 'advance' && remainingAdvance > 0) {
            paidPaise = Math.min(amountPaise, remainingAdvance);
            remainingAdvance -= paidPaise;
          }
          const bookingRef = refFor(rowNo, slotId);
          insertStmt.run(bookingRef, slotId, pitchId, date, hour, String(row.customer || '').trim(), phone, amountPaise, paidPaise, rowNo, now);
          bySlot.set(slotId, { slot_id: slotId, ref: bookingRef, phone, source: 'register', register_row: rowNo });
          report.push({ rowNo, slotId, outcome: 'IMPORTED', bookingRef, note: '' });
        }
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  report.sort((a, b) => a.rowNo - b.rowNo || a.slotId.localeCompare(b.slotId));
  return report;
}
