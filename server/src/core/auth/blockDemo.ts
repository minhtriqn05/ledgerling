import type { RequestHandler } from "express";
import { fail } from "../errors.ts";

// For what would lock every other visitor out of the shared demo account (change the password, log out of all devices),
// destroy it (delete the account), cost room or leave the app. A route says so with notForDemo.
export const blockDemo: RequestHandler = (req, _res, next) => {
  if (req.user?.isDemo) throw fail("DEMO_READ_ONLY", "Not available in the demo account");
  next();
};
