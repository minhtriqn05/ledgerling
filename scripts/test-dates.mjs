// npm run test:dates, in server/ or client/: the unit tests again on the days where dates go wrong. The CI runs it in
// UTC, where its machines live, and in the time zone of Vietnam (TZ).
import { spawnSync } from 'node:child_process';

const DAYS = [
  ['2026-12-31T23:30:00+07:00', 'the last half hour of the year in Vietnam'],
  ['2027-01-01T00:30:00+07:00', 'the new year in Vietnam, still the old one in UTC'],
  ['2027-02-28T12:00:00+07:00', 'the end of a short February'],
  ['2028-02-29T12:00:00+07:00', 'a leap day'],
  ['2027-03-31T12:00:00+07:00', 'a 31st before a month of 30 days'],
];

const red = DAYS.filter(([day, why]) => {
  console.log(`\n=== ${day}: ${why} (TZ=${process.env.TZ ?? 'of this computer'})`);
  return spawnSync('npx vitest run --reporter=dot', { shell: true, stdio: 'inherit', env: { ...process.env, TEST_NOW: day } }).status !== 0;
});
if (red.length) console.error(`\nRED on ${red.map(([day]) => day).join(', ')}`);
process.exit(red.length ? 1 : 0);
