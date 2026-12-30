// Task 4 (Certificate version): Online Payments with HMAC-SHA256 Webhooks & Refunds
// Uses Node.js built-in sqlite (node:sqlite) and crypto (node:crypto). No external packages.
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export function createPaymentSystem({ dbPath = ':memory:', secret = 'torodo-demo-secret' } = {}) {
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS simple_payments (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_ref    TEXT NOT NULL,
      payment_number TEXT NOT NULL UNIQUE,
      amount_paise   INTEGER NOT NULL CHECK (amount_paise > 0),
      refunded_paise INTEGER NOT NULL DEFAULT 0 CHECK (refunded_paise >= 0),
      status         TEXT NOT NULL CHECK (status IN ('started', 'paid', 'cancelled', 'refunded')),
      created_at     TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS simple_webhook_events (
      event_id       TEXT PRIMARY KEY,
      payment_number TEXT NOT NULL,
      received_at    TEXT NOT NULL
    );
  `);

  function signPayload(rawBody) {
    return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  }

  function verifySignature(rawBody, signatureHeader) {
    if (typeof signatureHeader !== 'string' || !signatureHeader) return false;
    const expected = signPayload(rawBody);
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signatureHeader, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  /** Step 3: Start a payment with status 'started'. */
  function startPayment(bookingRef, amountPaise) {
    if (!bookingRef || !Number.isInteger(amountPaise) || amountPaise <= 0) {
      return { status: 400, body: { error: 'Invalid bookingRef or amountPaise' } };
    }
    const paymentNumber = `PAY-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const createdAt = new Date().toISOString();
    db.prepare(`
      INSERT INTO simple_payments (booking_ref, payment_number, amount_paise, refunded_paise, status, created_at)
      VALUES (?, ?, ?, 0, 'started', ?)
    `).run(bookingRef, paymentNumber, amountPaise, createdAt);
    return {
      status: 201,
      body: {
        paymentNumber,
        bookingRef,
        amountPaise,
        status: 'started',
        checkoutUrl: `/mock-pay?payment=${paymentNumber}`,
      },
    };
  }

  /** Steps 4, 5, 6: Receive webhook. Only a valid HMAC-SHA256 signature can mark a payment 'paid'. */
  function handleWebhook(rawBody, signatureHeader) {
    if (!verifySignature(rawBody, signatureHeader)) {
      return { status: 401, body: { error: 'Invalid signature' } };
    }
    const payload = JSON.parse(rawBody);
    const { eventId, paymentNumber, event } = payload;
    if (!eventId || !paymentNumber || !event) {
      return { status: 400, body: { error: 'Missing eventId, paymentNumber, or event' } };
    }

    const payment = db.prepare(`SELECT * FROM simple_payments WHERE payment_number = ?`).get(paymentNumber);
    if (!payment) {
      return { status: 404, body: { error: 'Payment not found' } };
    }

    // Idempotency: ignore duplicate webhook deliveries
    const seen = db.prepare(`SELECT event_id FROM simple_webhook_events WHERE event_id = ?`).get(eventId);
    if (seen) {
      return { status: 200, body: { duplicate: true, payment: getPayment(paymentNumber) } };
    }

    db.exec('BEGIN');
    try {
      db.prepare(`INSERT INTO simple_webhook_events (event_id, payment_number, received_at) VALUES (?, ?, ?)`).run(
        eventId, paymentNumber, new Date().toISOString(),
      );
      if (event === 'payment.captured' && payment.status === 'started') {
        db.prepare(`UPDATE simple_payments SET status = 'paid' WHERE payment_number = ?`).run(paymentNumber);
      } else if (event === 'payment.cancelled' && payment.status === 'started') {
        db.prepare(`UPDATE simple_payments SET status = 'cancelled' WHERE payment_number = ?`).run(paymentNumber);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return { status: 200, body: { duplicate: false, payment: getPayment(paymentNumber) } };
  }

  /** Step 7: Refund a paid payment. Never allow refunding more than what was paid. */
  function refundPayment(paymentNumber, refundPaise) {
    const payment = getPayment(paymentNumber);
    if (!payment) return { status: 404, body: { error: 'Payment not found' } };
    if (payment.status !== 'paid' && payment.status !== 'refunded') {
      return { status: 409, body: { error: 'Only paid payments can be refunded' } };
    }
    if (!Number.isInteger(refundPaise) || refundPaise <= 0) {
      return { status: 400, body: { error: 'refundPaise must be a positive integer' } };
    }
    const available = payment.amount_paise - payment.refunded_paise;
    if (refundPaise > available) {
      return { status: 400, body: { error: `Refund (${refundPaise}) exceeds available amount (${available})` } };
    }
    const newRefunded = payment.refunded_paise + refundPaise;
    const newStatus = newRefunded === payment.amount_paise ? 'refunded' : 'paid';
    db.prepare(`UPDATE simple_payments SET refunded_paise = ?, status = ? WHERE payment_number = ?`).run(
      newRefunded, newStatus, paymentNumber,
    );
    return { status: 200, body: { payment: getPayment(paymentNumber) } };
  }

  function getPayment(paymentNumber) {
    return db.prepare(`SELECT * FROM simple_payments WHERE payment_number = ?`).get(paymentNumber) ?? null;
  }

  function countPayments() {
    return db.prepare(`SELECT COUNT(*) AS count FROM simple_payments`).get().count;
  }

  return { db, signPayload, startPayment, handleWebhook, refundPayment, getPayment, countPayments };
}
