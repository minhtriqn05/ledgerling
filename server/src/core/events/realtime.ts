import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import { authenticateToken } from "../auth/requireAuth.ts";
import { ApiError } from "../errors.ts";
import { log } from "../log.ts";
import { allowedOrigins } from "../origins.ts";
import { EVERYTHING, missedBy, when } from "./events.ts";

// Real-time news with Socket.IO, on the same HTTP server as Express.
// Every signed-in device opens one socket, which joins the room of its user. News goes to one room only, so a user never
// hears anything about another user. It holds no data, just what changed: the device then asks the normal, protected API.
// Until attachSocket has run (most tests, the seed script) nobody listens, and every function below does nothing.

let io: Server | null = null;
const roomOf = (userId: string) => `user:${userId}`;

// seq: the number of the write. A device that was away names the last one it knows, and hears what it has missed.
const tell = (target: { emit: (event: string, news: object) => unknown } | null, resources: Iterable<string>, seq: number) => {
  for (const resource of resources) target?.emit("data:changed", { resource, seq });
};

// The demo account is shared: a whole class can be connected to it, and every change makes each of these devices ask for its
// numbers again. For more than a few devices the news is collected and said to all of them together. The more there are, the
// longer it waits, so they never ask for more than about one answer a second.
const FEW_DEVICES = 5;
const WAIT_PER_DEVICE_MS = 1000;
const collected = new Map<string, { resources: Set<string>; seq: number }>();

function collect(room: string, resources: readonly string[], seq: number, devices: number) {
  const waiting = collected.get(room);
  if (waiting) {
    for (const resource of resources) waiting.resources.add(resource);
    waiting.seq = seq;
    return;
  }
  const news = { resources: new Set(resources), seq };
  collected.set(room, news);
  setTimeout(() => {
    collected.delete(room);
    tell(io && io.to(room), news.resources, news.seq);
  }, devices * WAIT_PER_DEVICE_MS).unref();
}

// `except` is the socket of the device that made the change; it has already updated itself
when("changed", (userId, { resources, except }, seq) => {
  if (!io) return;
  const room = roomOf(userId);
  const devices = io.sockets.adapter.rooms.get(room)?.size ?? 0;
  if (devices > FEW_DEVICES) collect(room, resources, seq, devices);
  else tell(except ? io.to(room).except(except) : io.to(room), resources, seq);
});

// The bell adds one at once. The text is read from the API, like everything else.
when("notified", (userId, { id, type }) => {
  io?.to(roomOf(userId)).emit("notification:new", { id, type });
});

// Runs for every connection, also after a reconnect. The checks are those of a normal request (requireAuth). The code of the
// error is the message: the client logs out on TOKEN_INVALID and keeps trying on anything else.
async function letIn(socket: Socket, next: (error?: Error) => void) {
  try {
    const { token } = socket.handshake.auth as { token?: unknown };
    if (!token) return next(new Error("TOKEN_MISSING"));
    if (typeof token !== "string") return next(new Error("TOKEN_INVALID"));
    socket.data.userId = (await authenticateToken(token)).id;
    next();
  } catch (error) {
    next(new Error(error instanceof ApiError ? error.code : "INTERNAL_ERROR"));
  }
}

// It joins the room first: what changes from now on is heard, what changed before is looked up
async function welcome(socket: Socket) {
  const { userId } = socket.data as { userId: string };
  // The device says whether somebody is looking at the app on it (openDevices)
  socket.on("device", (id: unknown) => (socket.data.device = typeof id === "string" ? id : null));
  await socket.join(roomOf(userId));
  const { since } = socket.handshake.auth as { since?: unknown };
  try {
    const { resources, seq } = await missedBy(userId, Number.isSafeInteger(since) ? (since as number) : undefined);
    tell(socket, resources, seq);
    socket.emit("data:position", { seq });
  } catch (error) {
    log.warn({ err: error }, "What a device has missed could not be read");
    socket.emit("data:changed", { resource: EVERYTHING });
  }
}

// The devices (modules/push) on which the user has the app in front of them at this moment. They need no push message.
export function openDevices(userId: string): Set<string> {
  const sockets = io?.sockets.adapter.rooms.get(roomOf(userId)) ?? [];
  const names = [...sockets].map((id) => (io!.sockets.sockets.get(id)?.data as { device?: string | null } | undefined)?.device);
  return new Set(names.filter((name) => typeof name === "string"));
}

export function attachSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, { cors: { origin: allowedOrigins() } });
  io.use(letIn);
  io.on("connection", welcome);
  return io;
}

export async function closeSocket() {
  await io?.close();
  io = null;
}

// The tokens of this user stopped working (log out of all devices, new password, disabled or deleted account): close the open
// sockets too, they would keep hearing news otherwise.
export function disconnectUser(userId: string) {
  io?.in(roomOf(userId)).disconnectSockets(true);
}
