// The same question while its answer is still being worked out: everybody who asks gets that one answer. Nothing is kept
// afterwards, so an answer is never older than the question.
const running = new Map<string, Promise<unknown>>();

export function shared<T>(key: string, task: () => Promise<T>): Promise<T> {
  const known = running.get(key);
  if (known) return known as Promise<T>;
  const answer = task().finally(() => running.delete(key));
  running.set(key, answer);
  return answer;
}
