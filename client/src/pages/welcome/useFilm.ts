import { useEffect, useState, type RefObject } from 'react';
import { useMediaQuery } from '../../hooks/useMediaQuery.ts';
import { whenIdle } from '../../utils/whenIdle.ts';
import { FILM_PICTURES } from './pictures.ts';

type Film = 'waiting' | 'playing' | 'still';

// Somebody who saves data gets the pictures only: the film is another half a megabyte
const savesData = () => Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData);

// The film gets ready when the page is loaded and has nothing else to do, so it never holds back the first screen, and is there before
// the first scroll. Returns a function that takes it back.
function whenQuiet(start: () => void) {
  if (document.readyState === 'complete') return whenIdle(start);
  let takeBack = () => window.removeEventListener('load', waitForIdle);
  function waitForIdle() {
    takeBack = whenIdle(start);
  }
  window.addEventListener('load', waitForIdle, { once: true });
  return () => takeBack();
}

// Outside the component: the React Compiler does not take a part of the app that comes later
const loadFilm = () => import('./film/film.ts');
const sceneIn = (page: Element, name: string) => page.querySelector(`[data-scene="${name}"]`)!;

// Plays the film behind the landing page (film/film.ts). 'still': this person or this device is better off without it, and every
// scene stands over a picture. isThere: false while the page is not drawn yet. isLeaving: the app is about to open. A film that does
// not play yet then stays away: getting it ready takes the time the app needs.
export function useFilm(page: RefObject<HTMLElement | null>, isThere: boolean, isLeaving: boolean): Film {
  // Not the hook of the motion library: that one reads the setting once and misses a change while the page is open
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [film, setFilm] = useState<Film>('waiting');
  const wanted = isThere && !reduced && film !== 'still' && !(isLeaving && film === 'waiting');

  useEffect(() => {
    if (!wanted || !page.current) return undefined;
    const root = page.current;
    let end: (() => void) | undefined;
    let left = false;

    async function start() {
      if (savesData()) return setFilm('still');
      const { playFilm } = await loadFilm();
      if (left) return undefined;
      end = playFilm({
        place: sceneIn(root, 'canvas'),
        scenes: { night: sceneIn(root, 'night'), mist: sceneIn(root, 'mist'), paper: sceneIn(root, 'paper'), closing: sceneIn(root, 'closing') },
        pictures: FILM_PICTURES,
        onReady: () => setFilm('playing'),
        giveUp: () => setFilm('still'),
      });
      return undefined;
    }

    const takeBack = whenQuiet(() => void start().catch(() => setFilm('still')));
    return () => {
      left = true;
      takeBack();
      end?.();
    };
  }, [wanted, page]);

  return reduced ? 'still' : film;
}
