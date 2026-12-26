import { once } from 'node:events';
import { Worker } from 'node:worker_threads';

const post = async (worker, job) => {
  worker.postMessage(job);
  // Rejects when the worker fails, so a mistake in the drawing code stops the program instead of leaving it waiting
  await once(worker, 'message');
};

// Threads that take the next job as soon as they are done with one: rows with hills take longer than rows with sky
export function openPool(size, workerData) {
  const workers = Array.from({ length: size }, () => new Worker(new URL('./worker.mjs', import.meta.url), { workerData }));
  return {
    async share(jobs) {
      const waiting = jobs.values();
      await Promise.all(workers.map(async (worker) => {
        for (const job of waiting) await post(worker, job);
      }));
    },
    askEach: (job) => Promise.all(workers.map((worker) => post(worker, job))),
    close: () => Promise.all(workers.map((worker) => worker.terminate())),
  };
}

export function inBlocks(rows, blockSize, job) {
  const blocks = [];
  for (let fromRow = 0; fromRow < rows; fromRow += blockSize) {
    blocks.push({ ...job, fromRow, toRow: Math.min(fromRow + blockSize, rows) });
  }
  return blocks;
}
