// Answers the server keeps for a moment instead of asking the database again. The promise is kept, not its result, so
// requests that arrive together share one question. Whoever changes the data empties the memory (the hooks of the
// models); the time limit is the safety net.
export function createMemory(maxAgeMs) {
  const kept = new Map(); // key -> { promise, until }, the oldest first

  function dropOld(now) {
    for (const [key, { until }] of kept) {
      if (until > now) return;
      kept.delete(key);
    }
  }

  return {
    get(key, load) {
      const now = Date.now();
      dropOld(now);
      if (!kept.has(key)) {
        const promise = Promise.resolve(load());
        kept.set(key, { promise, until: now + maxAgeMs });
        // A question that failed is asked again the next time
        promise.catch(() => {
          if (kept.get(key)?.promise === promise) kept.delete(key);
        });
      }
      return kept.get(key).promise;
    },
    forget: (key) => kept.delete(key),
    clear: () => kept.clear(),
  };
}

// Who a token belongs to (middlewares/requireAuth.js), by user id. models/User.js forgets an account when it changes.
export const accounts = createMemory(60 * 1000);

// Whose recurring rules were already looked at today (services/recurringService.js), by day and user id.
// models/RecurringRule.js empties it when a rule changes.
export const checkedRules = createMemory(24 * 60 * 60 * 1000);
