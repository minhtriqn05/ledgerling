import { chance, layeredNoise } from './noise.mjs';
import { addScaled, blend, clamp, copy, dot, setDirection, smoothstep, vector } from './vectors.mjs';

const RIDGES = 5;
// No ridge can reach this angle, so the upper sky does not have to ask for them
const ABOVE_ALL_RIDGES = 0.17;
const STARS_PER_TURN = 420;
const STARLIGHT = vector(0.8, 0.92, 1);

const shineAt = ([narrow, strong, wide, weak], nearSun) => nearSun ** narrow * strong + nearSun ** wide * weak;

const cloudColor = vector();

function addClouds(target, { clouds, seed }, ray, nearSun, layers) {
  // The clouds lie on a ceiling: the lower the view, the farther away and the closer together they are
  const reach = 1 / (ray[1] + 0.12);
  const thick = layeredNoise(ray[0] * reach * 1.15 + 4 + seed * 3.7, ray[2] * reach * 0.55 + seed * 1.9, layers) + 0.12;
  const cover = smoothstep(0.02, 0.42, thick) * clouds.cover * smoothstep(0.015, 0.12, ray[1]);
  if (cover === 0) return;
  blend(copy(cloudColor, clouds.shaded), clouds.bright, clouds.sunlit(nearSun));
  blend(target, cloudColor, cover * clouds.strength);
}

function addStars(target, ray, brightness) {
  const across = Math.atan2(ray[0], ray[2]) * STARS_PER_TURN;
  const up = Math.asin(ray[1]) * STARS_PER_TURN;
  const column = Math.floor(across);
  const row = Math.floor(up);
  const luck = chance(column, row + 991);
  if (luck <= 0.9962) return;
  const awayX = across - column - 0.5;
  const awayY = up - row - 0.5;
  const size = Math.exp(-(awayX * awayX + awayY * awayY) * 9) * (luck - 0.9962) * 260;
  addScaled(target, STARLIGHT, brightness * size * smoothstep(0.03, 0.2, ray[1]));
}

// The sky as water shows it (mirrored) or as it is. Water makes the sun wider, and nobody misses the finest clouds in it.
export function paintSky(target, light, ray, mirrored) {
  const height = Math.max(ray[1], 0);
  copy(target, light.horizon);
  blend(target, light.middle, smoothstep(0, 0.16, height));
  blend(target, light.zenith, smoothstep(0.08, 0.62, height));
  const nearSun = Math.max(dot(ray, light.sun), 0);
  addScaled(target, light.glow, nearSun ** 6 * 0.55 + nearSun ** 60 * 0.9);
  addScaled(target, light.sunColor, shineAt(mirrored ? light.mirrored : light.shine, nearSun));
  if (light.clouds && ray[1] > 0.015) addClouds(target, light, ray, nearSun, mirrored ? 4 : 6);
  if (mirrored) return;
  if (light.stars && ray[1] > 0.03) addStars(target, ray, light.stars);
  if (light.moon) blend(target, light.moon.color, smoothstep(light.moon.edge, light.moon.full, nearSun));
}

// For the ray read last: how much of it each ridge covers, and how far down to the foot of that ridge it is
const covers = new Float64Array(RIDGES);
const feet = new Float64Array(RIDGES);
const lowRay = vector();

// The outline of the far mountains is the same in every light, so it is worked out once for each ray
export function readRidges(ray) {
  covers.fill(0);
  const up = Math.asin(clamp(ray[1], -1, 1));
  if (up > ABOVE_ALL_RIDGES) return;
  const around = Math.atan2(ray[0], ray[2]);
  setDirection(lowRay, ray[0], 0.02, ray[2]);
  for (let ridge = 0; ridge < RIDGES; ridge++) {
    const outline = layeredNoise(around * (2.1 + ridge * 0.8) + ridge * 17.3, ridge * 5.7, 6) + 0.35;
    const top = 0.01 + 0.0126 * (RIDGES - ridge) + (0.02 + 0.012 * (4 - ridge)) * outline;
    covers[ridge] = smoothstep(top + 0.0009, top - 0.0009, up);
    feet[ridge] = smoothstep(top - 0.055, top, up);
  }
}

const farSky = vector();
const mountain = vector();
const foggy = vector();

// The sky with the mountains that are only painted on it, farthest first. Needs readRidges for the same ray.
export function paintHorizon(target, light, ray) {
  paintSky(target, light, ray, false);
  if (!covers.some((cover) => cover > 0)) return;
  paintSky(farSky, light, lowRay, true);
  for (let ridge = 0; ridge < RIDGES; ridge++) {
    if (covers[ridge] === 0) continue;
    const nearer = (ridge + 1) / 6;
    blend(copy(mountain, farSky), light.mountains, 0.16 + 0.62 * nearer * nearer);
    blend(copy(foggy, mountain), light.fog, 0.62);
    // Fog lies at the foot of each ridge, which is what keeps five flat shapes apart
    blend(target, blend(foggy, mountain, feet[ridge]), covers[ridge]);
  }
}
