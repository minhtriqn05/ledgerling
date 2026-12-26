// What would be lost if the page went away right now: a form with changes (context/UnsavedChangesContext.jsx), a change the
// API has not answered yet (api/client.js). As long as there is something, the browser asks before the page is closed or
// loaded again, and the app waits with its own reloads (swUpdate.js, codeReload.js).
let held = 0;
const waiting = new Set();

function ask(event) {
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
export function whenFree(run) {
  if (held === 0) run();
  else waiting.add(run);
}

export const reloadPage = () => window.location.reload();
export const reloadWhenFree = () => whenFree(reloadPage);
