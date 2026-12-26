import { mix } from './vectors.mjs';

const FULL_TURN = 6.2831853;

// A number from 0 up to 1 that is always the same for the same two whole numbers. The hills, the villages and the stars all
// come from it, so it stays with whole numbers of 32 bits: another way of rounding would give another valley.
export function chance(x, y) {
  let bits = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177);
  return ((bits ^ (bits >>> 16)) & 0xffffff) / 16777216;
}

// Every corner of the grid pulls in a direction of its own. Neighboring rays ask for the same corners again and again, and
// a sine and a cosine take longer than all the rest, so the last answers are kept. A corner that needs the place of another
// one takes it.
const PLACES = 4096;
const keptX = new Int32Array(PLACES).fill(-(2 ** 31));
const keptY = new Int32Array(PLACES);
const pullsX = new Float64Array(PLACES);
const pullsY = new Float64Array(PLACES);

function pull(cornerX, cornerY, x, y) {
  const place = (cornerX + Math.imul(cornerY, 73)) & (PLACES - 1);
  if (keptX[place] !== cornerX || keptY[place] !== cornerY) {
    const angle = chance(cornerX, cornerY) * FULL_TURN;
    keptX[place] = cornerX;
    keptY[place] = cornerY;
    pullsX[place] = Math.cos(angle);
    pullsY[place] = Math.sin(angle);
  }
  return pullsX[place] * x + pullsY[place] * y;
}

// Its slope has no sudden change between two cells, which would show as creases in the water
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// Smooth hills and dips around 0, about one per unit
export function noise(x, y) {
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  const insideX = x - cellX;
  const insideY = y - cellY;
  const acrossX = ease(insideX);
  const near = mix(pull(cellX, cellY, insideX, insideY), pull(cellX + 1, cellY, insideX - 1, insideY), acrossX);
  const far = mix(pull(cellX, cellY + 1, insideX, insideY - 1), pull(cellX + 1, cellY + 1, insideX - 1, insideY - 1), acrossX);
  return 1.41 * mix(near, far, ease(insideY));
}

// Every layer is turned and moved a little, or the cells of all layers would line up and show a grid
export function layeredNoise(x, y, layers) {
  let sum = 0;
  let strength = 0.5;
  for (let layer = 0; layer < layers; layer++) {
    sum += strength * noise(x, y);
    const turned = 1.6 * x + 1.2 * y;
    y = -1.2 * x + 1.6 * y + 3.1;
    x = turned + 7.3;
    strength *= 0.5;
  }
  return sum;
}
