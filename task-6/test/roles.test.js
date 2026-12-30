import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecoveryApp } from '../src/auth.js';

function setup() {
  const app = createRecoveryApp();
  app.addUser('cust', 'pass-cust', 'customer');
  app.addUser('desk', 'pass-desk', 'desk');
  app.addUser('owner', 'pass-owner', 'owner');
  app.db.prepare(`
    INSERT INTO bookings (id, venue, pitch, date, hour, customer, phone, amount_inr, status, made_by, archived)
    VALUES (1, 'Rau', 'Cricket', '2026-12-17', 17, 'Aarav', '9000084364', 800, 'confirmed', 'web', 0)
  `).run();

  const custToken = app.login('cust', 'pass-cust').body.token;
  const deskToken = app.login('desk', 'pass-desk').body.token;
  const ownerToken = app.login('owner', 'pass-owner').body.token;
  return { app, custToken, deskToken, ownerToken };
}

test('1. customer cannot change price (403 Forbidden)', () => {
  const { app, custToken } = setup();
  const res = app.changePrice(custToken, 1, 500);
  assert.equal(res.status, 403);
});

test('2. desk cannot change price (403 Forbidden)', () => {
  const { app, deskToken } = setup();
  const res = app.changePrice(deskToken, 1, 500);
  assert.equal(res.status, 403);
});

test('3. desk cannot export all bookings (403 Forbidden)', () => {
  const { app, deskToken } = setup();
  const res = app.exportBookings(deskToken);
  assert.equal(res.status, 403);
});

test('4. customer and desk cannot read activity log (403 Forbidden)', () => {
  const { app, custToken, deskToken, ownerToken } = setup();
  assert.equal(app.getActivityLog(custToken).status, 403);
  assert.equal(app.getActivityLog(deskToken).status, 403);
  assert.equal(app.getActivityLog(ownerToken).status, 200);
});

test('5. desk cannot manage staff (403 Forbidden)', () => {
  const { app, deskToken } = setup();
  assert.equal(app.manageStaff(deskToken, 'newguy', 'secret', 'desk').status, 403);
});

test('6. nobody (even owner) can hard-delete a booking (403); archive preserves row', () => {
  const { app, ownerToken, deskToken } = setup();
  assert.equal(app.deleteForever(ownerToken).status, 403);

  const arch = app.archiveBooking(deskToken, 1, 'customer called');
  assert.equal(arch.status, 200);
  const row = app.db.prepare('SELECT archived, status FROM bookings WHERE id = 1').get();
  assert.equal(row.archived, 1);

  const restored = app.restoreBooking(ownerToken, 1);
  assert.equal(restored.status, 200);
  assert.equal(app.verifyLogChain().ok, true);

  // Verify no plain-text password is stored
  const userRow = app.db.prepare(`SELECT password_hash FROM users WHERE username = 'owner'`).get();
  assert.notEqual(userRow.password_hash, 'pass-owner');
  assert.ok(userRow.password_hash.includes(':'));
});
