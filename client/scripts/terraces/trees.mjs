import { heightAt, terraceHeight } from './land.mjs';
import { chance, noise } from './noise.mjs';
import { facing } from './things.mjs';
import { blend, clamp, copy, dot, lit, paint, vector } from './vectors.mjs';

const LOW_LEAVES = paint(0x24452a);
const HIGH_LEAVES = paint(0x5b8440);
const AROUND_A_HOUSE = 6;
const ALONE = 20;

export const trees = [];

function plant(x, z, size) {
  const y = terraceHeight(heightAt(x, z)) - 0.8;
  trees.push({ x, y, z, size, middle: y + size, reach: size * 1.9 });
}

// Needs the finished land, like the houses the trees stand around
export function plantTrees(houses) {
  houses.forEach((house, index) => {
    for (let tree = 0; tree < AROUND_A_HOUSE; tree++) {
      const angle = chance(index * 7 + tree, 55) * 6.28;
      const away = 9 + chance(index, tree + 9) * 14;
      plant(house.x + Math.cos(angle) * away, house.z + Math.sin(angle) * away * 1.1 + 5, 2.6 + chance(tree, index + 70) * 2.6);
    }
  });
  for (let tree = 0; tree < ALONE; tree++) {
    const x = -330 + chance(tree, 301) * 680;
    const z = 300 + chance(tree, 302) * 560;
    // The view down the valley stays free
    if (Math.abs(x - 20) >= 80 || z >= 420) plant(x, z, 2.2 + chance(tree, 303) * 2.4);
  }
}

const length = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

// Without leaves a tree is three balls that grew together
function leaves(x, y, z, size) {
  const large = noise((x * 2.1 + y * 1.3) / size, (z * 2.1 - y * 0.9) / size);
  const small = noise((x * 5.7 - y * 3.1) / size, (z * 5.7 + y * 2.3) / size);
  return size * (0.2 * large + 0.09 * small);
}

export const treeShape = {
  strides: 48,
  touching: 0.04,
  stride: 0.72,
  distance({ x: treeX, y: treeY, z: treeZ, size }, x, y, z) {
    const awayX = x - treeX;
    const awayY = y - treeY - size * 0.95;
    const awayZ = z - treeZ;
    const crown = Math.sqrt(awayX * awayX * 1.15 + awayY * awayY * 0.8 + awayZ * awayZ * 1.15) - size;
    const right = length(awayX - size * 0.7, awayY + size * 0.25, awayZ - size * 0.2) - size * 0.68;
    const left = length(awayX + size * 0.65, awayY + size * 0.3, awayZ + size * 0.1) - size * 0.6;
    const away = Math.min(crown, right, left);
    // The leaves are the slow part and only change the outline: a ray that is still far away does not need them
    return away < size * 0.5 ? away + leaves(x, y, z, size) : away;
  },
};

const normal = vector();
const surface = vector();
const spot = { height: 0 };

// Everything about the point that is the same in every light
export function readTree(tree, x, y, z) {
  facing(normal, tree, treeShape, x, y, z, tree.size * 0.06);
  spot.height = clamp((y - tree.y) / tree.reach, 0, 1);
  blend(copy(surface, LOW_LEAVES), HIGH_LEAVES, spot.height);
}

export function paintTree(target, light, distance) {
  const sun = clamp(dot(normal, light.sun) * 0.7 + 0.3, 0, 1) * 0.75;
  lit(target, surface, light, sun, 0.35 + 0.65 * spot.height);
  blend(target, light.haze, (1 - Math.exp(-((distance / light.clearFor) ** 1.15))) * 0.88);
}
