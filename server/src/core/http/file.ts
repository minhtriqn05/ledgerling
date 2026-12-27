import { pipeline } from "node:stream/promises";
import type { Response } from "express";
import { log } from "../log.ts";
import { requestId } from "./requestLog.ts";

// A file instead of JSON: the browser saves the answer under this name. Its text goes out while it is still being made, so a
// long one needs no more memory than a short one.
export async function sendFile(res: Response, { filename, type, content }: { filename: string; type: string; content: AsyncIterable<string> }) {
  const parts = content[Symbol.asyncIterator]();
  // Whatever fails up to here is still a normal answer with an error code
  const first = await parts.next();
  res.set({ "Content-Type": `${type}; charset=utf-8`, "Content-Disposition": `attachment; filename="${filename}"` });
  try {
    await pipeline(async function* () {
      for (let part = first; !part.done; part = await parts.next()) yield part.value;
    }, res);
  } catch (error) {
    // The connection is cut, so the browser says that the download failed instead of keeping half a file. Nobody has to be
    // told when it was the browser that left.
    if ((error as NodeJS.ErrnoException).code !== "ERR_STREAM_PREMATURE_CLOSE") log.error({ err: error, requestId: requestId() }, "A file could not be sent to its end");
  }
}
