import { LOOKUP_NAMES } from "../services/lookupService.js";
import { httpError } from "../utils/httpError.js";
import { text } from "../utils/validation.js";

// ?lists=categories,wallets: puts the names, each one once, in req.lookupNames
export function validateLookups(req, res, next) {
  const names = [...new Set(text(req.query.lists).split(","))];
  if (!names.every((name) => LOOKUP_NAMES.includes(name))) {
    throw httpError(400, `Lists must be one or more of ${LOOKUP_NAMES.join(", ")}`);
  }
  req.lookupNames = names;
  next();
}
