import { useEffect, useState, type KeyboardEvent, type RefObject } from 'react';
import { useReducedMotion } from 'motion/react';
import { useOnScreen } from '../../hooks/useOnScreen.ts';

export const MOMENT_MS = 5600; // also the time a line takes to fill (OneDay.module.css)

// Which moment of the day is on the stage. The story goes on by itself while it is in the window, and stops for good at the last
// moment or when somebody chooses one. The mouse over it, or the focus in it, holds it as long as it is there.
export function useDayStory(ref: RefObject<HTMLElement | null>, count: number) {
  const reduced = useReducedMotion();
  const seen = useOnScreen(ref, '-25% 0px');
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const [chosen, setChosen] = useState(false);
  const plays = seen && !held && !chosen && !reduced && at < count - 1;

  useEffect(() => {
    if (!plays) return undefined;
    const timer = setTimeout(() => setAt(at + 1), MOMENT_MS);
    return () => clearTimeout(timer);
  }, [plays, at]);

  function choose(index: number) {
    setChosen(true);
    setAt(index);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    const moves: Record<string, number> = { ArrowRight: at + 1, ArrowLeft: at - 1 + count, Home: 0, End: count - 1 };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    const next = move % count;
    choose(next);
    event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  }

  return {
    at,
    plays,
    choose,
    stage: {
      onMouseEnter: () => setHeld(true),
      onMouseLeave: () => setHeld(false),
      onFocus: () => setHeld(true),
      onBlur: () => setHeld(false),
    },
    tab: (index: number) => ({ role: 'tab', 'aria-selected': index === at, tabIndex: index === at ? 0 : -1, onKeyDown: handleKeyDown }),
  };
}
