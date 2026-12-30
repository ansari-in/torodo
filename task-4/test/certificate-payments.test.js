import test from 'node:test';
import assert from 'node:assert/strict';
import { createPaymentSystem } from '../simple-payments.js';

test('1. paid: valid signed webhook marks payment as paid', () => {
  const sys = createPaymentSystem({ secret: 'my-secret' });
  const started = sys.startPayment('KB-1001', 160000);
  assert.equal(started.status, 201);
  assert.equal(started.body.status, 'started');

  const raw = JSON.stringify({ eventId: 'evt-1', paymentNumber: started.body.paymentNumber, event: 'payment.captured' });
  const sig = sys.signPayload(raw);
  const res = sys.handleWebhook(raw, sig);

  assert.equal(res.status, 200);
  assert.equal(res.body.payment.status, 'paid');
});

test('2. cancelled: cancelled webhook marks payment as cancelled', () => {
  const sys = createPaymentSystem({ secret: 'my-secret' });
  const started = sys.startPayment('KB-1002', 140000);

  const raw = JSON.stringify({ eventId: 'evt-2', paymentNumber: started.body.paymentNumber, event: 'payment.cancelled' });
  const sig = sys.signPayload(raw);
  const res = sys.handleWebhook(raw, sig);

  assert.equal(res.status, 200);
  assert.equal(res.body.payment.status, 'cancelled');
});

test('3. wrong signature: returns 401 and changes nothing', () => {
  const sys = createPaymentSystem({ secret: 'my-secret' });
  const started = sys.startPayment('KB-1003', 120000);

  const raw = JSON.stringify({ eventId: 'evt-3', paymentNumber: started.body.paymentNumber, event: 'payment.captured' });
  const res = sys.handleWebhook(raw, 'bad-signature');

  assert.equal(res.status, 401);
  assert.equal(sys.getPayment(started.body.paymentNumber).status, 'started');
});

test('4. message twice: duplicate webhook delivery changes nothing and keeps one payment', () => {
  const sys = createPaymentSystem({ secret: 'my-secret' });
  const started = sys.startPayment('KB-1004', 180000);

  const raw = JSON.stringify({ eventId: 'evt-4', paymentNumber: started.body.paymentNumber, event: 'payment.captured' });
  const sig = sys.signPayload(raw);

  const first = sys.handleWebhook(raw, sig);
  const second = sys.handleWebhook(raw, sig);

  assert.equal(first.status, 200);
  assert.equal(first.body.duplicate, false);
  assert.equal(second.status, 200);
  assert.equal(second.body.duplicate, true);
  assert.equal(sys.countPayments(), 1);
  assert.equal(sys.getPayment(started.body.paymentNumber).status, 'paid');
});

test('5. refund too large: refused when refund exceeds paid amount', () => {
  const sys = createPaymentSystem({ secret: 'my-secret' });
  const started = sys.startPayment('KB-1005', 100000);
  const raw = JSON.stringify({ eventId: 'evt-5', paymentNumber: started.body.paymentNumber, event: 'payment.captured' });
  sys.handleWebhook(raw, sys.signPayload(raw));

  const badRefund = sys.refundPayment(started.body.paymentNumber, 150000);
  assert.equal(badRefund.status, 400);
  assert.equal(sys.getPayment(started.body.paymentNumber).refunded_paise, 0);

  const okRefund = sys.refundPayment(started.body.paymentNumber, 100000);
  assert.equal(okRefund.status, 200);
  assert.equal(okRefund.body.payment.status, 'refunded');
});
