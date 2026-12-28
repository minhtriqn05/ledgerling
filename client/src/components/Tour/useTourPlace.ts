import { useLayoutEffect, useState, type RefObject } from 'react';
import { placeTourCard, type TourStep } from '../../utils/tour.ts';

// Where the element of a step is, or null when it is not on screen. The menu and the bar of a phone both have some of them, and only
// one of the two shows.
function findTarget(step: TourStep) {
  const places = [...document.querySelectorAll(`[data-tour="${step.target}"]`)].map((element) => element.getBoundingClientRect());
  return places.find(({ width, height }) => width > 0 && height > 0) ?? null;
}

// spot: where the element of the step is (or null); place: where the card next to it goes (null before the first measure).
export function useTourPlace(step: TourStep, cardRef: RefObject<HTMLDivElement | null>) {
  const [spot, setSpot] = useState<DOMRect | null>(null);
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null);

  // A layout effect runs before the browser paints: the card with the text of the new step already has its size, and it
  // is never drawn (or clicked) where the last step had it (F-042)
  useLayoutEffect(() => {
    function measure() {
      const target = findTarget(step);
      const card = cardRef.current!; // drawn with the dialog
      setSpot(target);
      setPlace(placeTourCard(target, { width: card.offsetWidth, height: card.offsetHeight }, { width: window.innerWidth, height: window.innerHeight }));
    }

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [step, cardRef]);

  return { spot, place };
}
