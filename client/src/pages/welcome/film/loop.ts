import { clamp } from './timeline.ts';

const AWAKE = 9000; // the lights go on for so long after the last movement
const SLOWS_DOWN = 2600; // and come to rest during the last part of it, instead of stopping dead

// Asks for frames only while somebody scrolls or moves the pointer, and a few seconds after: a page that is only read, and a
// hidden tab, cost nothing.
// onFrame(time, ms): time is how many seconds the film has run, ms how long this frame took. Returns false to stop for good.
export function makeLoop(onFrame: (time: number, ms: number) => boolean) {
  let awakeUntil = 0;
  let last = 0;
  let time = 0;
  let running = false;

  function frame(now: number) {
    const ms = now - last;
    last = now;
    time += (Math.min(100, ms) / 1000) * clamp((awakeUntil - now) / SLOWS_DOWN);
    running = onFrame(time, ms) && now < awakeUntil && !document.hidden;
    if (running) requestAnimationFrame(frame);
  }

  return function wake(awakeFor = AWAKE) {
    const now = performance.now();
    awakeUntil = Math.max(awakeUntil, now + awakeFor);
    if (running) return;
    running = true;
    last = now;
    requestAnimationFrame(frame);
  };
}
