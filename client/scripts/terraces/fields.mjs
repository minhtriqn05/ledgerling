// The color of the land where a ray meets it: water, rice, the edge of a field or the bank between two fields.
import { FLAT_UNTIL, heightAt, hillInMirror, sunReaching, TERRACE } from './land.mjs';
import { layeredNoise, noise } from './noise.mjs';
import { paintSky } from './sky.mjs';
import { blend, clamp, copy, dot, lit, mix, paint, setDirection, smoothstep, vector } from './vectors.mjs';

const YOUNG_RICE = paint(0x86b04a);
const RICE = paint(0x4f8f45);
const RIPE_RICE = paint(0xc9b25a);
const GRASS_EDGE = paint(0x6f8f45);
const EARTH_EDGE = paint(0x8a7a52);
const DARK_BANK = paint(0x3f6f33);
const DRY_BANK = paint(0x6d7a3d);
const MUD = paint(0x6b5a41);
const FAR_GREEN = paint(0x5f8a4a);

// Mist lies in the valley: this is the height at which it is as thick as a light says
const MIST_LEVEL = 28;

// What the last ray found on the land. All lights share it, and it is one object for the whole worker.
const spot = {
  x: 0, y: 0, z: 0, distance: 0, isWater: false, skyShare: 0, shine: 0, hidden: false, nearBank: 0, far: 0,
};
const surface = vector();
const normal = vector();
const hillNormal = vector();
const mirror = vector();
const overMirror = vector();

function readWater(ray, inside, slope) {
  const rippleX = 0.01 * noise(spot.x * 0.35, spot.z * 0.8);
  const rippleZ = 0.01 * noise(spot.x * 0.35 + 40, spot.z * 0.8);
  setDirection(normal, rippleX, 1, rippleZ);
  const against = dot(ray, normal);
  setDirection(mirror, ray[0] - 2 * against * normal[0], ray[1] - 2 * against * normal[1], ray[2] - 2 * against * normal[2]);
  // The flatter the view, the more water is a mirror; from above its mud shows. A little more mirror than real water.
  spot.shine = clamp((0.06 + 0.94 * (1 + against) ** 4.2) * 1.25 + 0.22, 0, 1);
  spot.hidden = hillInMirror(spot.x, spot.y, spot.z, mirror);
  spot.nearBank = smoothstep(FLAT_UNTIL - 0.3 * clamp(0.5 + slope, 0, 1), FLAT_UNTIL, inside);
}

function readDryLand(inside, crop, slopeX, slopeZ) {
  const grain = noise(spot.x * 0.9, spot.z * 0.9) * 0.5 + noise(spot.x * 2.7, spot.z * 2.7) * 0.3;
  let tilt = 0.4;
  let lean = 0;
  let open = 1;
  if (inside <= 0.07) {
    blend(copy(surface, GRASS_EDGE), EARTH_EDGE, 0.35 + 0.3 * grain);
    tilt = 1.4;
  } else if (inside < FLAT_UNTIL) {
    blend(copy(surface, YOUNG_RICE), RICE, clamp(0.5 + crop + grain * 0.7, 0, 1));
    if (crop > 0.4) blend(surface, RIPE_RICE, 0.8 * smoothstep(0.4, 0.55, crop));
    lean = grain * 0.18;
  } else {
    blend(copy(surface, DARK_BANK), DRY_BANK, clamp(0.45 + grain * 0.9, 0, 1));
    tilt = 4.6;
    // The foot of a bank sees less of the sky than its top
    open = mix(0.55, 1, (inside - FLAT_UNTIL) / (1 - FLAT_UNTIL));
  }
  setDirection(normal, -slopeX * tilt + lean, 1, -slopeZ * tilt);
  spot.skyShare = (0.55 + 0.45 * normal[1]) * open;
}

// Everything about the point that is the same in every light
export function readLand(from, ray, distance) {
  spot.x = from[0] + ray[0] * distance;
  spot.y = from[1] + ray[1] * distance;
  spot.z = from[2] + ray[2] * distance;
  spot.distance = distance;
  spot.far = smoothstep(420, 1100, distance);
  const { x, z } = spot;
  const steps = heightAt(x, z) / TERRACE;
  const step = Math.floor(steps);
  const inside = steps - step;
  const slopeX = (heightAt(x + 1.2, z) - heightAt(x - 1.2, z)) / 2.4;
  const slopeZ = (heightAt(x, z + 1.2) - heightAt(x, z - 1.2)) / 2.4;
  // Fields on the same step carry the same crop for a while, the next step starts anew
  const crop = noise(x / 38 + step * 3.37, z / 38 - step * 1.91);
  spot.isWater = inside > 0.07 && inside < FLAT_UNTIL && crop <= 0.3;
  if (spot.isWater) readWater(ray, inside, Math.sqrt(slopeX * slopeX + slopeZ * slopeZ));
  else readDryLand(inside, crop, slopeX, slopeZ);
  if (spot.far > 0) {
    setDirection(hillNormal, -slopeX, 1, -slopeZ);
    setDirection(overMirror, ray[0], 0.12 - ray[1], ray[2]);
  }
  return spot.isWater;
}

const reflection = vector();
const bank = vector();

function paintWater(target, light, sun) {
  paintSky(reflection, light, mirror, true);
  lit(bank, light.bank, light, 0.28, 0.9);
  if (spot.hidden) blend(reflection, bank, 0.82);
  blend(reflection, bank, spot.nearBank * 0.72);
  lit(target, MUD, light, 0.22 * sun, 0.7);
  blend(target, reflection, spot.shine);
}

function paintDryLand(target, light, ray, sun) {
  const direct = clamp(dot(normal, light.sun) * 0.85 + 0.15, 0, 1);
  // Leaves with the sun behind them glow
  const through = clamp(dot(ray, light.sun), 0, 1) ** 3 * 0.55;
  lit(target, surface, light, (direct + through) * sun, spot.skyShare);
}

const farColor = vector();
const farShine = vector();

// Far away the steps are thinner than a pixel and would flicker: there the hill gets one color, the mean of its fields
function blendFarHill(target, light, sun) {
  lit(farColor, FAR_GREEN, light, clamp(dot(hillNormal, light.sun) * 0.8 + 0.2, 0, 1) * sun, 0.85);
  paintSky(farShine, light, overMirror, true);
  blend(farColor, farShine, 0.16);
  blend(target, farColor, spot.far * 0.78);
}

const air = vector();
const mistColor = vector();

// Mist gets thinner with height, so what counts is the sum of it along the whole ray
function mistOnTheWay(light, from, ray) {
  const { mist, mistHeight, seed } = light;
  const { x, y, z, distance } = spot;
  const atStart = Math.exp(-(from[1] - MIST_LEVEL) / mistHeight);
  const atEnd = Math.exp(-(y - MIST_LEVEL) / mistHeight);
  const isLevel = Math.abs(ray[1]) <= 1e-4;
  const sum = isLevel ? mist * distance * atStart : mist * mistHeight * Math.abs((atEnd - atStart) / ray[1]);
  const patches = layeredNoise(x / 170 + seed, z / 170 + distance * 0.0006, 3);
  return sum * clamp(0.9 + 1.3 * patches, 0.15, 2.2);
}

function addAir(target, light, from, ray) {
  const nearSun = clamp(dot(ray, light.sun), 0, 1) ** 5;
  blend(copy(air, light.haze), light.hazeBeforeSun, nearSun * 0.6);
  blend(copy(mistColor, light.fog), air, 0.5);
  blend(target, air, (1 - Math.exp(-((spot.distance / light.clearFor) ** 1.15))) * 0.88);
  blend(target, mistColor, (1 - Math.exp(-mistOnTheWay(light, from, ray))) * 0.92);
}

// Needs readLand for the same ray
export function paintLand(target, light, from, ray) {
  const sun = mix(light.leastSun, 1, sunReaching(spot.x, spot.y + 0.5, spot.z, light.sun));
  if (spot.isWater) paintWater(target, light, sun);
  else paintDryLand(target, light, ray, sun);
  if (spot.far > 0) blendFarHill(target, light, sun);
  addAir(target, light, from, ray);
}
