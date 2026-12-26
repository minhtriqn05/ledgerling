import { z } from "zod";
import { say, type ErrorCode } from "../errors.ts";

// The ids in an address. A malformed one can never match anything, so it gets the same 404 as the id of somebody else's data.
export const idParam = (code: ErrorCode, message: string) => 
  z.string().regex(/^[0-9a-fA-F]{24}$/, say(code, message)).meta({ example: "6720b1b2c3d4e5f601234568" });

// The params of "/wallets/:id"
export const withId = (code: ErrorCode, message: string) => z.object({ id: idParam(code, message) });
