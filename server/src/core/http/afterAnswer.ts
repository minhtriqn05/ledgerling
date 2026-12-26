import type { Response } from "express";

// Work for the moment after a request has been answered and nothing was refused. The device that asked has read its answer
// by then: a new token, for example, before the socket of the old one is closed.
export function afterAnswer(res: Response, task: () => void) {
  res.once("finish", () => {
    if (res.statusCode < 400) task();
  });
}
