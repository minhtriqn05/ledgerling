import { createServer, request } from 'node:http';
import { connect } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';

// Stands between the app and the API and makes the API as slow as a measurement needs it: `delay` waits before every
// answer, and between sleep() and wake() nothing is answered (a free host that has to start first). `requests` lists what
// the app asked for.
export async function openGate({ port, apiPort }) {
  const gate = {
    delay: 0,
    requests: [],
    awake: Promise.resolve(),
    wake() {},
    sleep() {
      gate.awake = new Promise((resolve) => { gate.wake = resolve; });
    },
  };

  const server = createServer(async (req, res) => {
    if (req.method !== 'OPTIONS') gate.requests.push(`${req.method} ${req.url}`);
    await gate.awake;
    if (gate.delay) await sleep(gate.delay);
    // Whoever asked has left meanwhile
    if (res.destroyed) return;
    const { method, url: path, headers } = req;
    const asked = request({ host: 'localhost', port: apiPort, method, path, headers }, (answer) => {
      res.writeHead(answer.statusCode, answer.headers);
      answer.pipe(res);
    });
    asked.on('error', () => res.destroy());
    req.pipe(asked);
  });

  // The live updates (Socket.IO) are a WebSocket: its bytes go through as they are
  server.on('upgrade', async (req, socket, head) => {
    await gate.awake;
    const headers = Object.entries(req.headers).map(([name, value]) => `${name}: ${value}`);
    const api = connect({ port: apiPort, host: 'localhost' }, () => {
      api.write(`${[`GET ${req.url} HTTP/1.1`, ...headers].join('\r\n')}\r\n\r\n`);
      api.write(head);
      api.pipe(socket).pipe(api);
    });
    for (const [one, other] of [[api, socket], [socket, api]]) one.on('error', () => other.destroy());
  });

  await new Promise((resolve, reject) => server.once('error', reject).listen(port, resolve));
  gate.close = () => {
    server.closeAllConnections();
    server.close();
  };
  return gate;
}
