// node scripts/terraces.mjs [--only=wide|tall|late] [--samples=2] [--scale=1] [--workers=4] [--out=<folder>]
// Draws the rice terraces of the welcome page: one valley at different hours, and a map of it that tells the page how far
// away every point is (red) and where the water is (green). The same options always give the same pictures.
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { LAND_BYTES, LAND_ROWS } from './terraces/land.mjs';
import { inBlocks, openPool } from './terraces/pool.mjs';
import { sizeOf, VIEWS } from './terraces/views.mjs';

// The library that writes the pictures comes with the one that makes the icons of the app (npm run generate-pwa-assets)
const sharp = createRequire(import.meta.resolve('@vite-pwa/assets-generator'))('sharp');

// The page loads these over a phone connection. Quality goes down in steps until a picture fits.
const MOST_BYTES = 180_000;
const LOWEST_QUALITY = 40;
const PICTURE = { quality: 82 };
// The page only blurs and dims with the map, so it needs less quality. But red next to green is the worst case for webp, which
// keeps colors at half the size: without the finer way of halving them the edges of the water would be smeared.
const MAP = { quality: 70, smartSubsample: true };

const { values: options } = parseArgs({
  options: {
    only: { type: 'string' },
    samples: { type: 'string', default: '2' },
    scale: { type: 'string', default: '1' },
    // Two cores stay free for whoever sits at the machine
    workers: { type: 'string', default: String(Math.max(1, availableParallelism() - 2)) },
    out: { type: 'string', default: resolve(import.meta.dirname, '../src/assets/welcome') },
  },
});

function positive(name) {
  const value = Number(options[name]);
  if (value > 0 && (name === 'scale' || Number.isInteger(value))) return value;
  throw new Error(`--${name} has to be a ${name === 'scale' ? '' : 'whole '}number above 0`);
}

if (options.only && !VIEWS[options.only]) throw new Error(`--only is one of: ${Object.keys(VIEWS).join(', ')}`);

async function save(name, pixels, width, height, format) {
  const picture = sharp(pixels, { raw: { width, height, channels: 3 } });
  for (let { quality } = format; quality >= LOWEST_QUALITY; quality -= 3) {
    const file = await picture.clone().webp({ ...format, quality, effort: 6 }).toBuffer();
    if (file.length > MOST_BYTES) continue;
    await writeFile(join(options.out, `${name}.webp`), file);
    console.log(`${name}.webp  ${width}x${height}  ${(file.length / 1000).toFixed(1)} kB  quality ${quality}`);
    return;
  }
  throw new Error(`${name} does not fit in ${MOST_BYTES / 1000} kB`);
}

// Half the size is enough for the map. Each of its pixels is the mean of four, or the banks would get stairs.
function halfMap(map, width, height) {
  const sums = new Uint16Array((width / 2) * (height / 2) * 3);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const from = (row * width + column) * 2;
      const to = ((row >> 1) * (width / 2) + (column >> 1)) * 3;
      sums[to] += map[from];
      sums[to + 1] += map[from + 1];
    }
  }
  return Buffer.from(sums.map((sum) => Math.round(sum / 4)));
}

async function drawView(pool, viewName) {
  const view = VIEWS[viewName];
  const { width, height } = sizeOf(view, positive('scale'));
  const sharedBytes = (channels) => new Uint8Array(new SharedArrayBuffer(width * height * channels));
  const pictures = view.lights.map(() => sharedBytes(3));
  const map = sharedBytes(2);
  await pool.share(inBlocks(height, 4, { task: 'draw', view, width, height, samples: positive('samples'), pictures, map }));

  const suffix = view.suffix ?? viewName;
  for (const [index, light] of view.lights.entries()) {
    await save(`${light}-${suffix}`, Buffer.from(pictures[index]), width, height, PICTURE);
  }
  if (view.hasMap) await save(`map-${suffix}`, halfMap(map, width, height), width / 2, height / 2, MAP);
}

const started = performance.now();
const pool = openPool(positive('workers'), { heights: new SharedArrayBuffer(LAND_BYTES) });
try {
  await mkdir(options.out, { recursive: true });
  await pool.share(inBlocks(LAND_ROWS, 60, { task: 'raise' }));
  await pool.askEach({ task: 'settle' });
  for (const viewName of options.only ? [options.only] : Object.keys(VIEWS)) await drawView(pool, viewName);
  console.log(`Done in ${Math.round((performance.now() - started) / 1000)} s`);
} finally {
  await pool.close();
}
