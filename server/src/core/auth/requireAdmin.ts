import type { RequestHandler } from "express";
import { fail } from "../errors.ts";

// Runs after requireAuth, which reads the role from the database
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== "admin") throw fail("FORBIDDEN", "You do not have permission to do this");
  next();
};
