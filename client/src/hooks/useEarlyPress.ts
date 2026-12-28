import { useEffect } from 'react';
import { forgetPress, pressAgain } from '../utils/earlyPress.ts';

// For a page the build has drawn in advance: what somebody pressed before its code was there is pressed again. A moment later, when
// everything around the page is there too. Returns what the page does with every press, for its onClickCapture: one that gets here is
// heard by its button too, and pressed again it would close what it has just opened.
export function useEarlyPress() {
  useEffect(() => {
    const timer = setTimeout(pressAgain);
    return () => clearTimeout(timer);
  }, []);
  return forgetPress;
}
