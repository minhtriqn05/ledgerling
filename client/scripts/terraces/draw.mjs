import { paintLand, readLand } from './fields.mjs';
import { houses, houseShape, paintHouse, readHouse } from './houses.mjs';
import { distanceToLand, heightAt } from './land.mjs';
import { LIGHTS } from './lights.mjs';
import { chance } from './noise.mjs';
import { paintHorizon, readRidges } from './sky.mjs';
import { findNearest, found } from './things.mjs';
import { paintTree, readTree, trees, treeShape } from './trees.mjs';
import { addScaled, blend, clamp, copy, scale, set, setDirection, vector } from './vectors.mjs';

// After this distance the depth in the map is about two thirds of the whole
const DEPTH_SCALE = 700;

const camera = vector();
const forward = vector();
const right = vector();
const up = vector();
const ray = vector();

function placeCamera({ tilt }) {
  set(camera, -4, heightAt(-4, 0) + 104, -30);
  setDirection(forward, 0.03, Math.sin(tilt), Math.cos(tilt));
  setDirection(right, forward[2], 0, -forward[0]);
  setDirection(up, forward[1] * right[2], forward[2] * right[0] - forward[0] * right[2], -forward[1] * right[0]);
}

// What one ray sees, in every light: colors[i] belongs to lights[i]. The map gets the distance and whether it is water.
function look(lights, colors, seen) {
  const toLand = distanceToLand(camera, ray);
  const isHouse = findNearest(houses, houseShape, camera, ray, toLand);
  const isTree = !isHouse && findNearest(trees, treeShape, camera, ray, toLand);
  seen.distance = found.distance;
  seen.isWater = false;
  if (isHouse || isTree) {
    const { thing, distance } = found;
    const read = isHouse ? readHouse : readTree;
    const paintThing = isHouse ? paintHouse : paintTree;
    read(thing, camera[0] + ray[0] * distance, camera[1] + ray[1] * distance, camera[2] + ray[2] * distance);
    for (let i = 0; i < lights.length; i++) paintThing(colors[i], lights[i], distance);
  } else if (toLand === Infinity) {
    readRidges(ray);
    for (let i = 0; i < lights.length; i++) paintHorizon(colors[i], lights[i], ray);
  } else {
    seen.isWater = readLand(camera, ray, toLand);
    for (let i = 0; i < lights.length; i++) paintLand(colors[i], lights[i], camera, ray);
  }
}

// Bright light fades into white instead of being cut off, the way film shows it
function onFilm(light) {
  const x = Math.max(light, 0) * 0.92;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1);
}

const gray = vector();

// The mood of the hour: a share of the color is replaced by its brightness in a tint. A share below 0 makes it stronger.
function develop(color, { tint, tinted }) {
  const brightness = 0.25 * color[0] + 0.65 * color[1] + 0.1 * color[2];
  blend(color, scale(copy(gray, tint), brightness), tinted);
  return set(color, onFilm(color[0]), onFilm(color[1]), onFilm(color[2]));
}

function savePixel(picture, at, sum, share, grain) {
  for (let channel = 0; channel < 3; channel++) {
    picture[at + channel] = clamp((sum[channel] * share) ** (1 / 2.2) * 255 + grain + 0.5, 0, 255);
  }
}

// Draws these rows of a view into shared memory: one picture of three bytes per light, a map of two (depth, water)
export function drawRows({ view, width, height, samples, fromRow, toRow, pictures, map }) {
  placeCamera(view);
  const lights = view.lights.map((name) => LIGHTS[name]);
  const colors = lights.map(() => vector());
  const sums = lights.map(() => vector());
  const seen = { distance: 0, isWater: false };
  const halfHeight = Math.tan((view.angle * Math.PI) / 360);
  const halfWidth = (halfHeight * width) / height;
  const share = 1 / (samples * samples);

  for (let row = fromRow; row < toRow; row++) {
    for (let column = 0; column < width; column++) {
      let depth = 0;
      let water = 0;
      for (const sum of sums) sum.fill(0);
      for (let sample = 0; sample < samples * samples; sample++) {
        const x = ((column + ((sample % samples) + 0.5) / samples) / width) * 2 - 1;
        const y = 1 - ((row + (Math.floor(sample / samples) + 0.5) / samples) / height) * 2;
        aim(x * halfWidth, y * halfHeight);
        look(lights, colors, seen);
        lights.forEach((light, i) => addScaled(sums[i], develop(colors[i], light), 1));
        depth += 1 - Math.exp(-seen.distance / DEPTH_SCALE);
        water += seen.isWater ? 1 : 0;
      }
      const pixel = row * width + column;
      lights.forEach(({ seed }, i) => {
        // Half a step of noise hides the bands that eight bits leave in a dark sky
        savePixel(pictures[i], pixel * 3, sums[i], share, chance(column, row + seed * 7777) - 0.5);
      });
      map[pixel * 2] = depth * share * 255;
      map[pixel * 2 + 1] = water * share * 255;
    }
  }
}

function aim(x, y) {
  setDirection(
    ray,
    forward[0] + right[0] * x + up[0] * y,
    forward[1] + right[1] * x + up[1] * y,
    forward[2] + right[2] * x + up[2] * y,
  );
}
