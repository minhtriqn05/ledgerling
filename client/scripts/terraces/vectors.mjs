// Numbers, directions and colors. A picture is millions of rays, so nothing here makes a new array while drawing: every
// function writes into the array it is given first.

export const clamp = (value, low, high) => (value < low ? low : value > high ? high : value);
export const mix = (from, to, share) => from + (to - from) * share;

// Also works from the higher to the lower edge: then it falls instead of rising
export function smoothstep(from, to, value) {
  const share = clamp((value - from) / (to - from), 0, 1);
  return share * share * (3 - 2 * share);
}

export const vector = (x = 0, y = 0, z = 0) => Float64Array.of(x, y, z);

export function set(target, x, y, z) {
  target[0] = x;
  target[1] = y;
  target[2] = z;
  return target;
}

export const copy = (target, source) => set(target, source[0], source[1], source[2]);

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The same direction with a length of one
export function setDirection(target, x, y, z) {
  const shorter = 1 / Math.sqrt(x * x + y * y + z * z);
  return set(target, x * shorter, y * shorter, z * shorter);
}

export function blend(target, other, share) {
  target[0] += (other[0] - target[0]) * share;
  target[1] += (other[1] - target[1]) * share;
  target[2] += (other[2] - target[2]) * share;
  return target;
}

export function addScaled(target, other, amount) {
  target[0] += other[0] * amount;
  target[1] += other[1] * amount;
  target[2] += other[2] * amount;
  return target;
}

export function scale(target, amount) {
  target[0] *= amount;
  target[1] *= amount;
  target[2] *= amount;
  return target;
}

// 0x24505f as a screen shows it, turned into amounts of light, which can be added and multiplied
export function paint(hex) {
  const channel = (shift) => (((hex >> shift) & 255) / 255) ** 2.2;
  return vector(channel(16), channel(8), channel(0));
}

// What a surface sends back when it gets this much of the sun and this much of the light of the whole sky
export function lit(target, surface, light, sunShare, skyShare) {
  const { sunColor, ambient } = light;
  target[0] = surface[0] * (sunColor[0] * sunShare + ambient[0] * skyShare);
  target[1] = surface[1] * (sunColor[1] * sunShare + ambient[1] * skyShare);
  target[2] = surface[2] * (sunColor[2] * sunShare + ambient[2] * skyShare);
  return target;
}
