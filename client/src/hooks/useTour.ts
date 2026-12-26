import { useEffect, useState } from 'react';
import { isCodeNeeded } from '../utils/codeLoading.ts';
import { TOUR_SEEN_KEY } from '../utils/tour.ts';
import { useStoredBoolean } from './useStoredBoolean.ts';

// Waits for the first page to settle, so the tour does not start on a half-drawn screen
export const TOUR_START_DELAY_MS = 500;

// When the guided tour is open. The first time somebody signs in on this browser it starts by itself, unless a dialog
// is already open (the Quick add shortcut of the installed app, for example); after Skip or Done it only comes back with start().
// cancel: it could not start. It is not seen yet, so it starts by itself on the next visit.
export function useTour() {
  const [seen, setSeen] = useStoredBoolean(TOUR_SEEN_KEY);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (seen) return undefined;
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      timer = setTimeout(startAlone, TOUR_START_DELAY_MS);
    };
    // The code of the page, or of a dialog that was asked for, is still on its way
    function startAlone() {
      if (isCodeNeeded()) wait();
      else if (!document.querySelector('dialog[open]')) setOpen(true);
    }
    wait();
    return () => clearTimeout(timer);
  }, [seen]);

  return {
    open,
    start: () => setOpen(true),
    cancel: () => setOpen(false),
    finish: () => {
      setOpen(false);
      setSeen(true);
    },
  };
}
