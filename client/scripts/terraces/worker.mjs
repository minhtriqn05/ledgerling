import { parentPort, workerData } from 'node:worker_threads';
import { drawRows } from './draw.mjs';
import { buildHouses, houses } from './houses.mjs';
import { raiseLand, useHeights } from './land.mjs';
import { plantTrees } from './trees.mjs';

useHeights(workerData.heights);

const TASKS = {
  raise: ({ fromRow, toRow }) => raiseLand(fromRow, toRow),
  // Every worker does this itself, after the whole land is there
  settle() {
    buildHouses();
    plantTrees(houses);
  },
  draw: drawRows,
};

parentPort.on('message', (job) => {
  TASKS[job.task](job);
  parentPort.postMessage('done');
});
