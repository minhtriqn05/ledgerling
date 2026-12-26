// How many things somebody waits for right now: a change that is being saved, a file, the code of a page that was opened.
// api/client.js and codeLoading.js count them, the thin bar at the top of the page (hooks/useTopProgress.js) reads the number
// through useSyncExternalStore.
let active = 0;
const listeners = new Set();

function publish() {
  listeners.forEach((listener) => listener());
}

export function requestStarted() {
  active += 1;
  publish();
}

export function requestFinished() {
  active = Math.max(0, active - 1);
  publish();
}

// Did the API answer the last request? null until the first one is over (components/ApiStatus)
let answered = null;
export const didAnswer = () => answered;
export function noteAnswer(value) {
  answered = value;
  publish();
}

export function getActiveRequests() {
  return active;
}

export function subscribeToRequests(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
