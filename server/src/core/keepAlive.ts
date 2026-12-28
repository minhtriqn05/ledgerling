import type { Server } from "node:http";

// How long a connection stays open between two requests. Node closes it after 5 seconds, and a proxy in front of the server (Render has
// one) or a client that sends its next request in that very moment gets no answer: longer than those keep a quiet connection.
const KEEP_ALIVE_MS = 120 * 1000;

export function keepConnections(server: Server) {
  server.keepAliveTimeout = KEEP_ALIVE_MS;
}
