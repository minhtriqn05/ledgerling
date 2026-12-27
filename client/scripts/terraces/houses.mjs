import { heightAt, terraceHeight } from './land.mjs';
import { noise } from './noise.mjs';
import { facing } from './things.mjs';
import { blend, clamp, copy, dot, lit, paint, scale, vector } from './vectors.mjs';

// x, z, turned by, size: three villages on the slopes in front, two farther away
const PLACES = [
  [-96, 236, 0.5, 1.05], [-118, 252, 1.1, 1], [-101, 272, -0.3, 0.95],
  [128, 300, 0.9, 1.05], [150, 318, 0.2, 1], [112, 338, 1.5, 0.95],
  [-225, 480, 0.6, 1.05], [-200, 500, 1.3, 1],
  [240, 600, 0.4, 1.05], [268, 626, 1.2, 1], [30, 640, 0.8, 1],
];

const ROOF = paint(0x8a7350);
const WALL = paint(0x7a5636);

export const houses = [];

// Needs the finished land: a house stands on the field that is there
export function buildHouses() {
  for (const [x, z, angle, size] of PLACES) {
    const large = size * 1.25;
    const y = terraceHeight(heightAt(x, z)) - 0.2;
    houses.push({ x, y, z, large, cos: Math.cos(angle), sin: Math.sin(angle), middle: y + 2.4 * large, reach: 6 * large });
  }
}

// The last point as the house sees it: its own floor is 0, its long wall is along x
const inside = vector();

function enter(house, x, y, z) {
  const awayX = (x - house.x) / house.large;
  const awayZ = (z - house.z) / house.large;
  inside[0] = house.cos * awayX - house.sin * awayZ;
  inside[1] = (y - house.y) / house.large;
  inside[2] = house.sin * awayX + house.cos * awayZ;
}

const toWalls = () => Math.max(Math.abs(inside[0]) - 3.3, Math.abs(inside[1] - 1.5) - 1.5, Math.abs(inside[2]) - 2.1);

function toRoof() {
  const overWalls = inside[1] - 3;
  const slope = Math.abs(inside[2]) * 0.72 + overWalls * 0.7 - 1.92;
  return Math.max(slope, Math.abs(inside[0]) - 4.3 + overWalls * 0.25, -overWalls - 0.35);
}

export const houseShape = {
  strides: 70,
  touching: 0.015,
  stride: 0.8,
  distance(house, x, y, z) {
    enter(house, x, y, z);
    return Math.min(toWalls(), toRoof()) * house.large;
  },
};

const normal = vector();
const surface = vector();
const haze = vector();
const wallSpot = { isWindow: false };

// Everything about the point that is the same in every light
export function readHouse(house, x, y, z) {
  facing(normal, house, houseShape, x, y, z, 0.02);
  enter(house, x, y, z);
  const isRoof = toRoof() < toWalls();
  const [along, up] = inside;
  copy(surface, isRoof ? ROOF : WALL);
  if (isRoof) scale(surface, 0.8 + 0.4 * noise(along * 9, up * 3));
  wallSpot.isWindow = !isRoof && up > 1.1 && up < 2.2 && (Math.abs(along) + 0.35) % 2.2 < 0.9;
}

export function paintHouse(target, light, distance) {
  lit(target, surface, light, clamp(dot(normal, light.sun), 0, 1) * 0.8, 0.9);
  if (wallSpot.isWindow) {
    if (light.windows) copy(target, light.windows);
    else scale(target, 0.35);
  }
  blend(copy(haze, light.fog), light.horizon, 0.4);
  blend(target, haze, 1 - Math.exp(-distance / light.clearFor));
}
