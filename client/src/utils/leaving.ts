// What would be lost if the page went away right now: a form with changes (context/UnsavedChangesContext.tsx), a change the
// API has not answered yet (api/client.ts). As long as there is something, the browser asks before the page is closed or
// loaded again, and the app does not load itself again (swUpdate.ts, codeReload.ts).
let held = 0;
const waiting = new Set<() => void>();

function ask(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = ''; // older browsers only show the question with this
}

// Returns the function to call when nothing would be lost any more
export function holdPage() {
  held += 1;
  window.addEventListener('beforeunload', ask); // a second time changes nothing
  return function release() {
    held -= 1;
    if (held > 0) return;
    window.removeEventListener('beforeunload', ask);
    waiting.forEach((run) => run());
    waiting.clear();
  };
}

// Runs at once, or as soon as nothing would be lost
export function whenFree(run: () => void) {
  if (held === 0) run();
  else waiting.add(run);
}

export const isPageFree = () => held === 0;
export const reloadPage = () => window.location.reload();
export const reloadWhenFree = () => whenFree(reloadPage);
