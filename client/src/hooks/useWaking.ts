import { useEffect, useState } from 'react';

const KEY = 'ledgerling.wakeSeconds';
const USUAL_SECONDS = 45;
// An answer that takes longer than this comes from a server that was asleep, not from a slow connection
const ASLEEP_AFTER_MS = 3000;

export interface Waking {
  asleep: boolean;
  expected: number; // how many seconds it took the last time, in tens
  progress: number; // from 0 to 1; it never says "done" before it is
}
export const AWAKE: Waking = { asleep: false, expected: USUAL_SECONDS, progress: 0 };

function lastTime() {
  try {
    const seconds = Number(localStorage.getItem(KEY));
    return seconds > 0 ? seconds : USUAL_SECONDS;
  } catch {
    return USUAL_SECONDS;
  }
}

function remember(seconds: number) {
  try {
    localStorage.setItem(KEY, String(Math.round(seconds)));
  } catch {
    // The usual time is said again
  }
}

// The free server falls asleep when nobody uses it and needs up to a minute to answer again. While `waiting` takes long,
// this says so and how far it probably is, measured against the last time on this device.
export function useWaking(waiting: boolean): Waking {
  const [state, setState] = useState(AWAKE);

  useEffect(() => {
    if (!waiting) return undefined;
    const start = performance.now();
    const expected = lastTime();
    const passed = () => (performance.now() - start) / 1000;

    const timer = setInterval(() => {
      if (passed() * 1000 < ASLEEP_AFTER_MS) return;
      setState({ asleep: true, expected: Math.ceil(expected / 10) * 10, progress: Math.min(0.95, passed() / expected) });
    }, 1000);

    return () => {
      clearInterval(timer);
      if (passed() * 1000 >= ASLEEP_AFTER_MS) remember(passed());
      setState(AWAKE);
    };
  }, [waiting]);

  return state;
}
