// What houses and trees have in common: a shape given by its distance to any point, inside a ball that most rays miss.
import { setDirection } from './vectors.mjs';

// The last thing found. One object for the whole worker, because every ray asks.
export const found = { thing: null, distance: Infinity };

// Finds the nearest of these things on a ray, if there is one before the limit
export function findNearest(things, shape, from, ray, limit) {
  found.thing = null;
  found.distance = limit;
  for (const thing of things) {
    const toX = thing.x - from[0];
    const toY = thing.middle - from[1];
    const toZ = thing.z - from[2];
    const along = toX * ray[0] + toY * ray[1] + toZ * ray[2];
    if (along <= 0 || along - thing.reach >= found.distance) continue;
    const aside = toX * toX + toY * toY + toZ * toZ - along * along;
    if (aside < thing.reach * thing.reach) walkTo(thing, shape, from, ray, along);
  }
  return found.thing !== null;
}

function walkTo(thing, shape, from, ray, along) {
  let distance = along - thing.reach;
  for (let stride = 0; stride < shape.strides && distance < along + thing.reach; stride++) {
    const left = shape.distance(thing, from[0] + ray[0] * distance, from[1] + ray[1] * distance, from[2] + ray[2] * distance);
    if (left < shape.touching) {
      if (distance < found.distance) {
        found.thing = thing;
        found.distance = distance;
      }
      return;
    }
    distance += left * shape.stride;
  }
}

// The way a surface faces is the way in which the distance to it grows fastest
export function facing(target, thing, shape, x, y, z, probe) {
  const here = shape.distance(thing, x, y, z);
  const growsX = shape.distance(thing, x + probe, y, z) - here;
  const growsY = shape.distance(thing, x, y + probe, z) - here;
  const growsZ = shape.distance(thing, x, y, z + probe) - here;
  return setDirection(target, growsX, growsY, growsZ);
}
