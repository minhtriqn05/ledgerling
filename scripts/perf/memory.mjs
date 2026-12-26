// Loaded into the API by `npm run perf:api` (node --import): says how much memory the process holds, on a port of its own.
// The API itself does not have to know that it is measured, so an older version can be measured too.
import { createServer } from 'node:http';

const MB = 1024 * 1024;
let most = 0;
const look = () => {
  const { rss } = process.memoryUsage();
  most = Math.max(most, rss);
  return rss;
};
setInterval(look, 100).unref();

createServer((_req, res) => res.end(JSON.stringify({ now: Math.round(look() / MB), most: Math.round(most / MB) })))
  .listen(Number(process.env.MEMORY_PORT))
  .unref();
