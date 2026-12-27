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

function listen(stage: Stage, scenes: Scenes, signal: AbortSignal, wake: () => void, onResize: () => void) {
  const pointer = makePointer();
  const quietly = { passive: true, signal };
  window.addEventListener('scroll', wake, quietly);
  window.addEventListener('resize', onResize, quietly);
  document.addEventListener('visibilitychange', () => !document.hidden && wake(), quietly);
  window.addEventListener('pointermove', ({ clientX, clientY }) => {
    const [x, y] = [clientX / window.innerWidth, clientY / window.innerHeight];
    pointer.move(x, y);
    const inMist = scenes.mist.getBoundingClientRect().top < 40 && scenes.paper.getBoundingClientRect().top > 0;
    if (inMist) stage.wipe(x, y);
    wake();
  }, quietly);
  return pointer;
}

async function play({ place, scenes, pictures, onReady }: Film, canvas: HTMLCanvasElement, signal: AbortSignal, stop: () => void) {
  const stage = await openStage(canvas);
  if (signal.aborted) return stage?.close();
  if (!stage) return stop();
  signal.addEventListener('abort', stage.close);
  // A graphics chip that went away (the computer slept) leaves a black canvas: the pictures of the page are better than that
  canvas.addEventListener('webglcontextlost', stop, { signal });

  const quality = makeQuality();
  const camera = makeCamera(scenes);
  const fit = () => stage.size(...quality.sizeFor(place.clientWidth, place.clientHeight, window.devicePixelRatio));
  const wake = makeLoop((time, ms) => {
    if (signal.aborted) return false;
    const look = camera(time, pointer.step(), stage.has);
    if (!look) return true;
    stage.draw(look);
    const verdict = quality.frameTook(ms);
    if (verdict === 'changed') fit();
    if (verdict === 'give up') stop();
    return verdict !== 'give up';
  });

  let upright = isUpright();
  const load = () => loadPictures(stage, pictures, signal, () => (fit(), wake(), onReady()), () => wake(2000));
  const pointer = listen(stage, scenes, signal, () => wake(), () => {
    fit();
    wake();
    // A phone that is turned needs the other pictures
    if (upright !== isUpright()) load().catch(stop);
    upright = isUpright();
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
