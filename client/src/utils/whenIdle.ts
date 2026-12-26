// Runs something when the browser has nothing better to do, or after 2 seconds at the latest. Returns a function that calls it off.
// Safari has no requestIdleCallback: there a short wait has to do.
export function whenIdle(run: () => void) {
  // Safari does not have it
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(run, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const timer = setTimeout(run, 200);
  return () => clearTimeout(timer);
}
