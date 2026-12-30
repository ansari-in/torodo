// The front-desk day sheet, check-in and desk payments. Rules: docs/desk-rules.md.
import { ApiError } from './http.js';
import { istParts, isValidDate, weekdayOf } from './ist.js';
import { getVenue, openHoursOf } from './venues.js';

/** Rule D2: what the desk may see about one booking (never a full phone number). */
export function bookingView(row) {
  return {
    id: row.id,
    ref: row.ref,
    slotId: row.slot_id,
    pitchId: row.pitch_id,
    date: row.date,
    hour: row.hour,
    name: row.customer_name,
    phoneLast4: String(row.phone || '').slice(-4),
    amountPaise: row.amount_paise,
    paidPaise: row.paid_paise,
    duePaise: Math.max(0, row.amount_paise - row.paid_paise),
    source: row.source,
    checkin: row.checkin,
    checkinAt: row.checkin_at,
  };
}

/** Rules D1 and D3: GET /api/desk/day?venue=VN&date=2026-12-19 */
export function daySheet(db, venueId, date) {
  const venue = getVenue(venueId);
  if (!venue) throw new ApiError(404, 'NO_SUCH_VENUE', `Unknown venue: ${venueId}`);
  if (!isValidDate(date)) throw new ApiError(400, 'INVALID_INPUT', 'date must be YYYY-MM-DD');

  const hours = openHoursOf(venue, date);
  const pitchIds = venue.pitches.map((p) => p.id);
  const placeholders = pitchIds.map(() => '?').join(',');
  const rows = db.prepare(`
    SELECT * FROM bookings
    WHERE status = 'booked' AND date = ? AND pitch_id IN (${placeholders})
    ORDER BY hour ASC, pitch_id ASC
  `).all(date, ...pitchIds);

  const bookings = rows.map(bookingView);
  const totals = {
    bookings: bookings.length,
    arrived: bookings.filter((b) => b.checkin === 'arrived').length,
    noShow: bookings.filter((b) => b.checkin === 'no_show').length,
    amountPaise: bookings.reduce((s, b) => s + b.amountPaise, 0),
    paidPaise: bookings.reduce((s, b) => s + b.paidPaise, 0),
    duePaise: bookings.reduce((s, b) => s + b.duePaise, 0),
  };

  return {
    venue: { id: venue.id, name: venue.name, area: venue.area, pitches: venue.pitches },
    date,
    weekday: weekdayOf(date),
    closed: hours.length === 0,
    hours,
    bookings,
    totals,
  };
}

/** Rule D4: POST /api/desk/bookings/:id/checkin  { "status": "arrived" | "no_show" | null } */
export function setCheckin(db, id, body, now) {
  const booking = db.prepare(`SELECT * FROM bookings WHERE id = ? AND status = 'booked'`).get(Number(id));
  if (!booking) throw new ApiError(404, 'NO_SUCH_BOOKING', 'Booking not found');
  const status = body?.status ?? null;
  if (status !== null && status !== 'arrived' && status !== 'no_show') {
    throw new ApiError(400, 'INVALID_INPUT', 'status must be arrived, no_show, or null');
  }
  const checkinAt = status === null ? null : now;
  db.prepare(`UPDATE bookings SET checkin = ?, checkin_at = ? WHERE id = ?`).run(status, checkinAt, booking.id);
  const updated = db.prepare(`SELECT * FROM bookings WHERE id = ?`).get(booking.id);
  return bookingView(updated);
}

/** Rule D5: POST /api/desk/bookings/:id/payments  { "amountPaise": 50000, "method": "cash" | "upi" } */
export function addPayment(db, id, body, now) {
  const booking = db.prepare(`SELECT * FROM bookings WHERE id = ? AND status = 'booked'`).get(Number(id));
  if (!booking) throw new ApiError(404, 'NO_SUCH_BOOKING', 'Booking not found');
  const amountPaise = Number(body?.amountPaise);
  const method = body?.method;
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new ApiError(400, 'INVALID_INPUT', 'amountPaise must be a positive integer');
  }
  if (method !== 'cash' && method !== 'upi') {
    throw new ApiError(400, 'INVALID_INPUT', 'method must be cash or upi');
  }
  const due = booking.amount_paise - booking.paid_paise;
  if (amountPaise > due) {
    throw new ApiError(409, 'OVERPAYMENT', `Only ${due} paise is due on this booking`);
  }
  db.exec('BEGIN');
  try {
    db.prepare(`INSERT INTO desk_payments (booking_id, amount_paise, method, created_at) VALUES (?, ?, ?, ?)`).run(
      booking.id, amountPaise, method, now,
    );
    db.prepare(`UPDATE bookings SET paid_paise = paid_paise + ? WHERE id = ?`).run(amountPaise, booking.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  const updated = db.prepare(`SELECT * FROM bookings WHERE id = ?`).get(booking.id);
  return bookingView(updated);
}
