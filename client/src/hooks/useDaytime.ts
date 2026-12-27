import { useEffect, useRef, useState } from 'react';
import { forgetDrawn } from '../utils/compilerMemory.ts';
import { partOfDay, todayInput } from '../utils/vnDate.ts';

const daytimeNow = () => `${todayInput()} ${partOfDay()}`;
const LOOK_EVERY_MS = 60 * 1000;

// The day in Vietnam and the part of it, like "2026-12-25 morning": the page is drawn again when it changes, so "today",
// "3 days left" and "Good morning" are true the next day too. The clock is looked at once a minute, and when the tab comes
// back (a hidden tab may have slept).
export function useDaytime() {
  const [daytime, setDaytime] = useState(daytimeNow);
  const last = useRef(daytime);

  useEffect(() => {
    function look() {
      const now = daytimeNow();
      if (document.visibilityState !== 'visible' || now === last.current) return;
      last.current = now;
      forgetDrawn();
      setDaytime(now);
    }
    const timer = setInterval(look, LOOK_EVERY_MS);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, []);

  return daytime;
}
