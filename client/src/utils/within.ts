// The result of a promise, or undefined when it takes longer than this. The work itself goes on.
export function within<Result>(ms: number, promise: Promise<Result>): Promise<Result | undefined> {
  return Promise.race([
    promise,
    new Promise<undefined>((resolve) => {
      setTimeout(resolve, ms, undefined);
    }),
  ]);
}
