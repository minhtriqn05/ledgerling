// The hours of the day. Colors with "0x" are what the screen should show, the others are amounts of light and may be above 1.
import { addScaled, blend, copy, paint, scale, setDirection, smoothstep, vector } from './vectors.mjs';

const towards = (x, y, z) => setDirection(vector(), x, y, z);
const glowing = (r, g, b, strength) => scale(vector(r, g, b), strength);

const WHITE = vector(1, 1, 1);
const RICE_BANK = paint(0x3f6a3a);

// A shine is [how narrow, how strong] twice: the core and the soft part around it. The "sun" of a night is its moon.
const DAY_SUN = [2600, 18, 420, 0.5];
const DAY_MIRROR = [300, 2.2, 1, 0];
const DARK = [1, 0, 1, 0];

const night = {
  seed: 0,
  sun: towards(0.1, 0.36, 0.93),
  sunColor: glowing(0.56, 0.8, 1, 0.62),
  ambient: vector(0.018, 0.036, 0.056),
  zenith: paint(0x04080f),
  middle: paint(0x0b1d2b),
  horizon: paint(0x24505f),
  glow: glowing(0.26, 0.62, 0.72, 0.34),
  fog: paint(0x1b3a48),
  clearFor: 1900,
  mist: 0.003,
  mistHeight: 15,
  // The moon itself is not in the sky: on the page a coin hangs in its place
  shine: DARK,
  mirrored: [240, 2.6, 28, 0.45],
  stars: 1,
  mountains: paint(0x0b1c24),
  bank: RICE_BANK,
  windows: vector(2.6, 1.35, 0.45),
  // Black shadows would swallow half of the valley at night
  leastSun: 0.55,
  tint: vector(0.62, 1.02, 1.24),
  tinted: 0.55,
};

// Eleven o'clock: the same night with less light everywhere, weaker lamps, and a small moon that is far up
const late = {
  ...night,
  seed: 4,
  sun: towards(0.16, 0.5, 0.93),
  sunColor: glowing(0.6, 0.8, 1, 0.42),
  ambient: vector(0.01, 0.02, 0.034),
  zenith: paint(0x02050b),
  middle: paint(0x06111c),
  horizon: paint(0x15323f),
  glow: glowing(0.26, 0.55, 0.7, 0.16),
  fog: paint(0x10242f),
  mist: 0.0022,
  mirrored: [420, 2.4, 40, 0.4],
  stars: 1.25,
  moon: { edge: Math.cos(0.0178), full: Math.cos(0.0168), color: vector(1.5, 1.75, 1.85) },
  mountains: paint(0x07131a),
  windows: vector(1.3, 0.62, 0.2),
};

const dawn = {
  seed: 1,
  sun: towards(0.4, 0.155, 0.9),
  sunColor: glowing(1, 0.64, 0.38, 2.7),
  ambient: vector(0.22, 0.34, 0.52),
  zenith: paint(0x5f9fe4),
  middle: paint(0xeebdc2),
  horizon: paint(0xffd9b0),
  glow: glowing(1, 0.55, 0.28, 0.85),
  fog: paint(0xeed6d8),
  clearFor: 2300,
  mist: 0.0034,
  mistHeight: 14,
  shine: DAY_SUN,
  mirrored: DAY_MIRROR,
  clouds: { cover: 0.62, strength: 0.78, whiter: 0.3, sunlit: (nearSun) => 0.1 * nearSun ** 3 },
  mountains: paint(0x6f8fb0),
  bank: RICE_BANK,
  leastSun: 0,
  tint: vector(1.05, 1, 0.97),
  tinted: -0.18,
};

const noon = {
  seed: 2,
  sun: towards(-0.46, 0.74, 0.49),
  sunColor: glowing(1, 0.96, 0.84, 2.45),
  ambient: vector(0.3, 0.46, 0.64),
  zenith: paint(0x2f8de0),
  middle: paint(0x86c6f4),
  horizon: paint(0xdff3fc),
  glow: glowing(1, 1, 0.95, 0.22),
  fog: paint(0xcfe7f4),
  clearFor: 3600,
  mist: 0.0008,
  mistHeight: 12,
  shine: DAY_SUN,
  mirrored: DAY_MIRROR,
  clouds: { cover: 0.85, strength: 0.78, whiter: 0.75, sunlit: () => 0 },
  mountains: paint(0x5d93a8),
  bank: paint(0x4e8a3c),
  leastSun: 0,
  tint: WHITE,
  tinted: -0.12,
};

const dusk = {
  seed: 3,
  sun: towards(-0.2, 0.085, 0.976),
  sunColor: glowing(1, 0.4, 0.19, 2.5),
  ambient: vector(0.14, 0.17, 0.36),
  zenith: paint(0x26306f),
  middle: paint(0x8f5a86),
  horizon: paint(0xf58a55),
  glow: glowing(1, 0.36, 0.14, 0.75),
  fog: paint(0x71608c),
  clearFor: 2700,
  mist: 0.0015,
  mistHeight: 13,
  shine: DAY_SUN,
  mirrored: DAY_MIRROR,
  clouds: {
    cover: 0.72, strength: 0.7, shaded: paint(0xb8708a), bright: paint(0xffa877), sunlit: (nearSun) => smoothstep(0.55, 0.98, nearSun),
  },
  mountains: paint(0x54406e),
  bank: RICE_BANK,
  windows: vector(1.9, 0.95, 0.32),
  leastSun: 0,
  tint: WHITE,
  tinted: -0.1,
};

// The mixes that would otherwise be made again for every ray
function prepared(light) {
  const { fog, horizon, sunColor, clouds } = light;
  return {
    ...light,
    haze: blend(copy(vector(), fog), horizon, 0.45),
    hazeBeforeSun: addScaled(copy(vector(), horizon), sunColor, 0.18),
    clouds: clouds && {
      ...clouds,
      shaded: clouds.shaded ?? blend(copy(vector(), horizon), WHITE, clouds.whiter),
      bright: clouds.bright ?? sunColor,
    },
  };
}

export const LIGHTS = { night: prepared(night), dawn: prepared(dawn), noon: prepared(noon), dusk: prepared(dusk), late: prepared(late) };
