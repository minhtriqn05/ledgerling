import { useLayoutEffect, useState } from 'react';
import { placeTourCard } from '../../utils/tour.js';

// Where the element of a step is, or null when it is not on screen
function findTarget(step) {
  const rect = document.querySelector(`[data-tour="${step.target}"]`)?.getBoundingClientRect();
  return rect && rect.width > 0 && rect.height > 0 ? rect : null;
}

// spot: where the element of the step is (or null); place: where the card next to it goes (null before the first measure).
// menuOpen: the state of the phone menu, because the element only has its place once the menu is open.
export function useTourPlace(step, menuOpen, cardRef) {
  const [spot, setSpot] = useState(null);
  const [place, setPlace] = useState(null);

  // A layout effect runs before the browser paints: the card with the text of the new step already has its size, and it
  // is never drawn (or clicked) where the last step had it (F-042)
  useLayoutEffect(() => {
    function measure() {
      const target = findTarget(step);
      const card = cardRef.current;
      setSpot(target);
      setPlace(placeTourCard(target, { width: card.offsetWidth, height: card.offsetHeight }, { width: window.innerWidth, height: window.innerHeight }));
    }

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [step, menuOpen, cardRef]);

  return { spot, place };
}
