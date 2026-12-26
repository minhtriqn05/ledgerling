// The result of a promise, or undefined when it takes longer than this. The work itself goes on.
export function within(ms, promise) {
  return Promise.race([
    promise,
    new Promise((resolve) => {
      setTimeout(resolve, ms);
    }),
  ]);
}
