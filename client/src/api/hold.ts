import { useSyncExternalStore } from 'react';

// The demo can be open before the server is awake (demo/packedDemo.ts). There is no session then, so what the pages ask waits here
// until there is one, instead of being refused.
let session: Promise<void> | null = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

// Returns the function that lets them go
export function holdRequests() {
  let resolve = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  session = promise;
  tell();
  return () => {
    if (session === promise) session = null;
    resolve();
    tell();
  };
}

// The promise to wait for, or null when a request can go at once
export const heldUntil = () => session;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const useHeld = () => useSyncExternalStore(subscribe, () => session !== null, () => false);
