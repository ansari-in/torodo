// Step 7: Send 20 simultaneous joins for the last free place in KB1 (12 places).
import { createBatchSystem } from './src/batches.js';

const sys = createBatchSystem();
for (let i = 1; i <= 11; i++) {
  sys.joinCourse('KB1', `Member ${i}`, `98000000${String(i).padStart(2, '0')}`);
}

const results = await Promise.all(
  Array.from({ length: 20 }, (_, i) =>
    Promise.resolve().then(() =>
      sys.joinCourse('KB1', `Applicant ${i + 1}`, `99000010${String(i).padStart(2, '0')}`),
    ),
  ),
);

const newMembers = results.filter((r) => r.result === 'member').length;
const waitlisted = results.filter((r) => r.result.startsWith('waiting_')).length;
const kb1 = sys.listCourses().find((c) => c.id === 'KB1');

console.log(`20 concurrent joins for last place in KB1 (capacity ${kb1.places}):`);
console.log(`- new members: ${newMembers}`);
console.log(`- waitlisted:  ${waitlisted}`);
console.log(`- final count: ${kb1.members}/${kb1.places} members, ${kb1.waiting} waiting`);
if (kb1.members > kb1.places) {
  process.exitCode = 1;
}
