import test from 'node:test';
import assert from 'node:assert/strict';
import { createBatchSystem } from '../src/batches.js';

const MINI_BATCHES = [
  { id: 'B1', name: 'Cricket', venue: 'Vijay Nagar', days: ['Mon', 'Wed'], starts: '17:00', ends: '18:00', places: 2, monthly_fee_inr: 1500 },
  { id: 'B2', name: 'Football', venue: 'Rau', days: ['Mon'], starts: '17:30', ends: '18:30', places: 2, monthly_fee_inr: 1600 },
  { id: 'B3', name: 'Evening Run', venue: 'Palasia', days: ['Mon'], starts: '18:00', ends: '19:00', places: 2, monthly_fee_inr: 1200 },
];

test('1. free places become members, extra joins go to waiting list in order', () => {
  const sys = createBatchSystem({ batches: MINI_BATCHES });
  assert.equal(sys.joinCourse('B1', 'A', '9800000001').result, 'member');
  assert.equal(sys.joinCourse('B1', 'B', '9800000002').result, 'member');
  assert.equal(sys.joinCourse('B1', 'C', '9800000003').result, 'waiting_1');
  assert.equal(sys.joinCourse('B1', 'D', '9800000004').result, 'waiting_2');
});

test('2. same phone written differently is rejected as already_in', () => {
  const sys = createBatchSystem({ batches: MINI_BATCHES });
  assert.equal(sys.joinCourse('B1', 'A', '+91 98765 43210').result, 'member');
  assert.equal(sys.joinCourse('B1', 'A', '098765-43210').result, 'already_in');
  assert.equal(sys.joinCourse('B1', 'A', '9876543210').result, 'already_in');
});

test('3. when a member leaves, the person waiting longest becomes a member', () => {
  const sys = createBatchSystem({ batches: MINI_BATCHES });
  sys.joinCourse('B1', 'A', '9800000001', '2026-12-01T10:00:00Z');
  sys.joinCourse('B1', 'B', '9800000002', '2026-12-01T10:01:00Z');
  sys.joinCourse('B1', 'C', '9800000003', '2026-12-01T10:02:00Z');
  sys.joinCourse('B1', 'D', '9800000004', '2026-12-01T10:03:00Z');

  const res = sys.leaveCourse('B1', '9800000001');
  assert.equal(res.result, 'left');
  assert.equal(res.promotedPhone, '9800000003');

  const view = sys.listCourses('9800000003').find((c) => c.id === 'B1');
  assert.equal(view.yourStatus, 'member');
});

test('4. overlapping batches give time_clash; back-to-back batches are allowed', () => {
  const sys = createBatchSystem({ batches: MINI_BATCHES });
  assert.equal(sys.joinCourse('B1', 'A', '9800000001').result, 'member');
  assert.equal(sys.joinCourse('B2', 'A', '9800000001').result, 'time_clash');
  assert.equal(sys.joinCourse('B3', 'A', '9800000001').result, 'member');
});

test('5. 20 concurrent joins for the last place never exceed capacity', async () => {
  const sys = createBatchSystem({ batches: MINI_BATCHES });
  sys.joinCourse('B1', 'First', '9800000000');

  const results = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      Promise.resolve().then(() => sys.joinCourse('B1', `P${i}`, `98000010${String(i).padStart(2, '0')}`)),
    ),
  );

  const members = results.filter((r) => r.result === 'member');
  const waiting = results.filter((r) => r.result.startsWith('waiting_'));
  assert.equal(members.length, 1);
  assert.equal(waiting.length, 19);
  assert.equal(sys.listCourses().find((c) => c.id === 'B1').members, 2);
});
