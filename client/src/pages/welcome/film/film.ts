import { makeCamera, makePointer, type Scenes } from './camera.ts';
import { makeLoop } from './loop.ts';
import { makeQuality } from './quality.ts';
import { openStage, type Hour, type Stage } from './stage.ts';

export type { Scenes };
export type Pictures = Record<Hour | 'map', { wide: string; tall: string }>;

interface Film {
  place: Element; // where the canvas goes
  scenes: Scenes;
  pictures: Pictures;
  onReady: () => void; // the canvas shows its first frame
  giveUp: () => void; // this device cannot play the film
}

const isUpright = () => window.innerHeight > window.innerWidth;
// A phone gets its first frames and then rests until somebody touches it. They look like the picture under them.
const isTouched = () => Boolean(window.matchMedia?.('(pointer: coarse)').matches);
const FIRST_LOOK = 500;

// Puts the pictures on the stage. The first two are all the first scene needs, the others come while it is being read.
async function loadPictures(stage: Stage, pictures: Pictures, signal: AbortSignal, onFirst: () => void, onNext: () => void) {
  const load = (name: Hour | 'map') => stage.load(name, pictures[name][isUpright() ? 'tall' : 'wide']);
  await Promise.all([load('map'), load('night')]);
  if (signal.aborted) return;
  onFirst();
  for (const hour of ['dawn', 'noon', 'dusk'] as const) {
    await load(hour);
    if (signal.aborted) return;
    onNext();
  }
}

interface Listeners {
  onMove: (x: number, y: number) => void; // the pointer, from 0 to 1, from the top left
  wake: () => void;
  onResize: () => void;
}

function listen(signal: AbortSignal, { onMove, wake, onResize }: Listeners) {
  const quietly = { passive: true, signal };
  window.addEventListener('scroll', wake, quietly);
  window.addEventListener('resize', onResize, quietly);
  document.addEventListener('visibilitychange', () => !document.hidden && wake(), quietly);
  window.addEventListener('pointermove', ({ clientX, clientY }) => {
    onMove(clientX / window.innerWidth, clientY / window.innerHeight);
    wake();
  }, quietly);
}

async function play({ place, scenes, pictures, onReady }: Film, canvas: HTMLCanvasElement, signal: AbortSignal, stop: () => void) {
  const stage = await openStage(canvas);
  if (signal.aborted) return stage?.close();
  if (!stage) return stop();
  signal.addEventListener('abort', stage.close);
  // A graphics chip that went away (the computer slept) leaves a black canvas: the pictures of the page are better than that
  canvas.addEventListener('webglcontextlost', stop, { signal });

  const quality = makeQuality();
  const camera = makeCamera(scenes, signal);
  const pointer = makePointer();
  const fit = () => stage.size(...quality.sizeFor(place.clientWidth, place.clientHeight, window.devicePixelRatio));
  const wake = makeLoop((time, ms) => {
    if (signal.aborted) return false;
    const look = camera.look(time, ms, pointer.step(ms), stage.has);
    if (!look) return true;
    const verdict = quality.frameTook(ms, !camera.isResting());
    if (verdict === 'give up') {
      stop();
      return false;
    }
    // Before the drawing: a new size empties the canvas
    if (verdict === 'changed') fit();
    stage.draw(look);
    return true;
  });

  let upright = isUpright();
  const first = isTouched() ? FIRST_LOOK : undefined;
  const load = () => loadPictures(stage, pictures, signal, () => (fit(), wake(first), onReady()), () => wake(FIRST_LOOK));
  listen(signal, {
    onMove(x, y) {
      pointer.move(x, y);
      if (camera.isInMist()) stage.wipe(x, y);
    },
    wake: () => wake(),
    onResize() {
      fit();
      wake();
      // A phone that is turned needs the other pictures
      if (upright !== isUpright()) load().catch(stop);
      upright = isUpright();
    },
  });
  await load();
}

// Plays the film behind the page: one canvas for all of it. Returns a function that ends it.
export function playFilm(film: Film) {
  const canvas = document.createElement('canvas');
  const ending = new AbortController();
  film.place.append(canvas);

  function end() {
    ending.abort();
    canvas.remove();
  }
  function stop() {
    if (ending.signal.aborted) return;
    end();
    film.giveUp();
  }

  play(film, canvas, ending.signal, stop).catch(stop);
  return end;
}
