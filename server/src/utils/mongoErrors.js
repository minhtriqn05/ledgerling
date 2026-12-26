// MongoDB answers 11000 when a unique index refuses a document
export const DUPLICATE_KEY = 11000;

// true when an insert failed only because some documents were already there (insertMany with ordered: false lists
// one write error per refused document). Used where two requests may insert the same documents at the same moment.
export function isOnlyDuplicates(err) {
  const errors = err?.writeErrors?.length ? err.writeErrors : [err];
  return errors.every((writeError) => (writeError?.code ?? writeError?.err?.code) === DUPLICATE_KEY);
}
