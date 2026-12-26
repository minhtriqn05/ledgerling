// A set-up file of the unit tests (server/vitest.config.js, client/vitest.config.js). TEST_NOW moves the clock:
// TEST_NOW=2027-02-28T12:00:00+07:00 npm test runs every test on that day. Only the date moves; timers stay real and
// time goes on, so nothing that waits behaves differently. npm run test:dates uses it for the days where dates go wrong.
if (process.env.TEST_NOW) {
  const RealDate = globalThis.Date;
  const shift = RealDate.parse(process.env.TEST_NOW) - RealDate.now();
  if (Number.isNaN(shift)) throw new Error(`TEST_NOW is no date: ${process.env.TEST_NOW}`);
  const now = () => RealDate.now() + shift;
  // A proxy and not a class: a date made anywhere is still an instance of Date
  globalThis.Date = new Proxy(RealDate, {
    construct: (target, args, newTarget) => Reflect.construct(target, args.length ? args : [now()], newTarget),
    apply: () => new RealDate(now()).toString(),
    get: (target, key) => (key === 'now' ? now : Reflect.get(target, key)),
  });
}
