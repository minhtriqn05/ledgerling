// Answers the server keeps for a moment instead of asking the database again. The promise is kept, not its result, so
// requests that arrive together share one question. Whoever changes the data forgets the answer; the time limit is the
// safety net.
export function createMemory<Answer>(maxAgeMs: number) {
  const kept = new Map<string, { promise: Promise<Answer>; until: number }>(); // the oldest first

  function dropOld(now: number) {
    for (const [key, { until }] of kept) {
      if (until > now) return;
      kept.delete(key);
    }
  }

  return {
    get(key: string, load: () => Answer | Promise<Answer>): Promise<Answer> {
      const now = Date.now();
      dropOld(now);
      const known = kept.get(key);
      if (known) return known.promise;
      const promise = Promise.resolve(load());
      kept.set(key, { promise, until: now + maxAgeMs });
      // A question that failed is asked again the next time
      promise.catch(() => {
        if (kept.get(key)?.promise === promise) kept.delete(key);
      });
      return promise;
    },
    forget: (key: string) => kept.delete(key),
    clear: () => kept.clear(),
  };
}
