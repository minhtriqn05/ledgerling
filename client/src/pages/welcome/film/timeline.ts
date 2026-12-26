import type { Hour, Look } from './stage.ts';

// What the canvas shows at each moment of the scroll: a whole day, from a night full of questions to a quiet one. Only numbers go
// in and out, so the film can be tested without a graphics chip.

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const between = (from: number, to: number, at: number) => from + (to - from) * at;

// 0 before `from`, 1 after `to`, and it starts and ends slowly in between
export function ease(from: number, to: number, value: number) {
  const at = clamp((value - from) / (to - from));
  return at * at * (3 - 2 * at);
}

export interface Moment {
  night: number; // how far each scene has been scrolled, from 0 to 1
  mist: number;
  closing: number;
  time: number; // seconds the film has run. It stands still while nobody touches the page.
  sinceMist: number; // seconds since the mist was first seen
  pointer: [number, number]; // from -1 to 1, up is positive
  wide: number; // width / height of the window
  has: (hour: Hour) => boolean; // whether a picture has been downloaded
}

const LENS = 2.747; // the same number as F in shader.ts
const SWEEP_TIME = 0.15;

const still = ({ time, pointer: [x, y] }: Moment): Look => ({
  from: 'night',
  to: 'night',
  mix: 0,
  fog: 0,
  zoom: 1,
  shift: [x, y * 0.6],
  time,
  coin: [0, 0],
  coinFar: 9,
  coinShown: 0,
  open: 0,
  turn: 0,
  tilt: 0,
  sweep: -1.7 + ((time * SWEEP_TIME) % 1) * 5.2,
  halo: [0.2, 0.22],
  tunnel: 0,
  white: 0,
});

// Where the coin hangs before anything moves. The picture under the film (Backdrop.tsx) shows it at the same place.
export const coinPlace = (wide: number) => (wide < 1 ? { x: 0.1, y: 0.34, far: 7.4 } : { x: wide * 0.43, y: 0.2, far: 5.4 });

// The coin hangs in the night like a moon, turns to face the reader, and the eye goes through its square hole into the light
function throughTheHole(moment: Moment): Look {
  const { night, time, wide, pointer: [x, y] } = moment;
  const place = coinPlace(wide);
  const way = clamp((night - 0.06) / 0.56);
  const middle = ease(0, 0.42, way);
  const out = ease(0.9, 1, night);
  const swing = Math.sin(time * 0.7) * 0.012;
  return {
    ...still(moment),
    zoom: 1.02 + way * 0.5,
    coinShown: 1,
    coinFar: between(place.far, -10.7, way ** 1.55) - ease(0.6, 0.92, night) * 0.9 - out * 1.9,
    coin: [((place.x * place.far) / LENS) * (1 - middle), (((place.y + swing) * place.far) / LENS) * (1 - middle)],
    turn: (0.46 + Math.sin(time * 0.33) * 0.18 + x * 0.3) * (1 - middle),
    tilt: (-0.2 + y * 0.18 + Math.sin(time * 0.41) * 0.05) * (1 - middle),
    tunnel: ease(0.1, 0.3, way),
    white: ease(0.56, 0.7, night) * 0.34 + out * 0.66,
  };
}

// The mist goes with the scroll, or by itself after a while: nobody has to work for it
function mistLifts(moment: Moment): Look {
  const { mist, sinceMist, has } = moment;
  const from = has('dawn') ? 'dawn' : 'night';
  return {
    ...still(moment),
    from,
    to: has('noon') ? 'noon' : from,
    mix: ease(0.34, 0.6, mist) * 0.9,
    zoom: 1.14 - 0.12 * ease(0, 0.6, mist),
    fog: Math.min(1 - ease(0.02, 0.26, mist), 1 - ease(1.6, 4.6, sinceMist)),
  };
}

// Dusk turns to night, and the four L come back together
function nightAgain(moment: Moment): Look {
  const { closing, time, wide, has, pointer: [x, y] } = moment;
  const far = wide < 1 ? 7.4 : 6.1;
  return {
    ...still(moment),
    from: has('dusk') ? 'dusk' : 'night',
    mix: ease(0.1, 0.62, closing),
    zoom: 1.12 - 0.1 * closing,
    coinShown: ease(0.16, 0.3, closing),
    open: 1.5 * (1 - clamp((closing - 0.18) / 0.56)) ** 2.2,
    coinFar: far,
    coin: [0, (0.33 * far) / LENS],
    turn: (1 - ease(0.2, 0.8, closing)) * 2.4 + Math.sin(time * 0.33) * 0.22 + x * 0.25,
    tilt: -0.1 + y * 0.15,
    halo: [0.22 * ease(0.6, 0.9, closing), 0.2],
  };
}

export function lookAt(moment: Moment, isClosing: boolean): Look {
  if (moment.night < 1) return throughTheHole(moment);
  return isClosing ? nightAgain(moment) : mistLifts(moment);
}
