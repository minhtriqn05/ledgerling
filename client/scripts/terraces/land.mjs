// The valley: smooth hills kept as a grid of heights, cut into steps only when a ray asks for them.
import { noise } from './noise.mjs';
import { clamp, smoothstep } from './vectors.mjs';

const COLUMNS = 3200;
export const LAND_ROWS = 3600;
export const LAND_BYTES = COLUMNS * LAND_ROWS * Float32Array.BYTES_PER_ELEMENT;
const LEFT = -1000;
const FRONT = -40;
const CELL = 0.625;

// One terrace: how high it is, and which part of that height is the flat field before the bank to the next one
export const TERRACE = 2.35;
export const FLAT_UNTIL = 0.84;

// Rays that got this far have only the painted mountains in front of them
const FARTHEST = 2050;
const HIGHEST = 330;

let heights = null;

// All workers read the same memory: a copy for each of them would take 46 MB
export function useHeights(buffer) {
  heights = new Float32Array(buffer);
}

function hill(x, z, centerX, centerZ, width, stretch) {
  const acrossX = (x - centerX) / width;
  const acrossZ = (z - centerZ) / (width * stretch);
  return Math.exp(-(acrossX * acrossX + acrossZ * acrossZ));
}

function smoothHeight(x, z) {
  const river = 70 * Math.sin(z / 310 + 0.4) + 34 * Math.sin(z / 128 + 1.2);
  const fromRiver = (x - river) / 190;
  const valley = 46 * (1 - Math.exp(-fromRiver * fromRiver));
  const bumps = 22 * noise(x / 300 + 3.1, z / 300 + 8.2) + 12 * noise(x / 118 + 1.7, z / 118 + 5.5) + 3 * noise(x / 46, z / 46 + 9);
  const near = 40 * hill(x, z, -190, 260, 130, 1.25) + 48 * hill(x, z, 270, 430, 165, 1.2) + 26 * hill(x, z, 40, 600, 120, 1.1);
  const far = 120 * hill(x, z, -380, 820, 230, 1.2) + 130 * hill(x, z, 430, 980, 250, 1.2) + 90 * hill(x, z, -60, 1250, 220, 1);
  return valley + bumps + near + far + z * 0.018;
}

// Without this the edges of the fields would be as smooth as the lines on a map; people dug these by hand
const wobble = (x, z) => 0.55 * noise(x / 19 + 3, z / 19) + 0.9 * noise(x / 64, z / 64 + 7);

export function raiseLand(fromRow, toRow) {
  for (let row = fromRow; row < toRow; row++) {
    const z = FRONT + row * CELL;
    for (let column = 0; column < COLUMNS; column++) {
      const x = LEFT + column * CELL;
      heights[row * COLUMNS + column] = smoothHeight(x, z) + wobble(x, z);
    }
  }
}

export function heightAt(x, z) {
  const across = clamp((x - LEFT) / CELL, 0, COLUMNS - 2);
  const along = clamp((z - FRONT) / CELL, 0, LAND_ROWS - 2);
  const column = across | 0;
  const row = along | 0;
  const shareX = across - column;
  const shareZ = along - row;
  const at = row * COLUMNS + column;
  const front = heights[at] * (1 - shareX) + heights[at + 1] * shareX;
  const back = heights[at + COLUMNS] * (1 - shareX) + heights[at + COLUMNS + 1] * shareX;
  return front * (1 - shareZ) + back * shareZ;
}

// The height after the cut into steps. The small wall at the edge of a field is what keeps the water in it.
export function terraceHeight(height) {
  const steps = height / TERRACE;
  const step = Math.floor(steps);
  const inside = steps - step;
  const bank = inside < FLAT_UNTIL ? 0 : smoothstep(FLAT_UNTIL, 1, inside);
  const wall = inside < 0.07 ? 0.13 * smoothstep(0, 0.03, inside) * (1 - smoothstep(0.045, 0.07, inside)) : 0;
  return TERRACE * (step + bank + wall);
}

// A ray walks in strides, so it stops a little inside the ground: halving the last stride finds the surface itself
function surfaceBetween(from, ray, above, below) {
  for (let turn = 0; turn < 14; turn++) {
    const middle = 0.5 * (above + below);
    const ground = terraceHeight(heightAt(from[0] + ray[0] * middle, from[2] + ray[2] * middle));
    if (from[1] + ray[1] * middle < ground) below = middle;
    else above = middle;
  }
  return below;
}

export function distanceToLand(from, ray) {
  let before = 0;
  let distance = 2;
  for (let stride = 0; stride < 620 && distance < FARTHEST; stride++) {
    const y = from[1] + ray[1] * distance;
    if (y > HIGHEST && ray[1] > 0) return Infinity;
    const height = heightAt(from[0] + ray[0] * distance, from[2] + ray[2] * distance);
    const overHill = y - height;
    // High above the hill the steps do not matter yet, and their many edges would make the strides short
    if (overHill > TERRACE * 1.25) {
      before = distance;
      distance += Math.max(overHill * 0.42, 0.35);
      continue;
    }
    const overStep = y - terraceHeight(height);
    if (overStep < 0) return surfaceBetween(from, ray, before, distance);
    before = distance;
    distance += clamp(overStep * 0.42, 0.05 + distance * 0.00035, TERRACE);
  }
  return Infinity;
}

// How much of the sun reaches a point: 0 behind a hill, in between where the light only just passes over it. The smooth
// hills are enough here, the shadow of a single step is narrower than a pixel.
export function sunReaching(x, y, z, sun) {
  let distance = 3;
  let open = 1;
  for (let stride = 0; stride < 46 && distance < 420; stride++) {
    const above = y + sun[1] * distance - heightAt(x + sun[0] * distance, z + sun[2] * distance);
    if (above < -0.4) return 0;
    open = Math.min(open, (6 * (above + 0.4)) / distance);
    distance += clamp(above * 0.7, 2.2, 24);
  }
  return clamp(open, 0, 1);
}

// Whether the water shows a hill at this point instead of the sky
export function hillInMirror(x, y, z, ray) {
  let distance = 4;
  for (let stride = 0; stride < 20; stride++) {
    if (y + ray[1] * distance < heightAt(x + ray[0] * distance, z + ray[2] * distance)) return true;
    distance *= 1.28;
  }
  return false;
}
