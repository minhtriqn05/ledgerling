import { useSyncExternalStore } from 'react';
import { isPageFree, reloadPage } from './leaving.ts';

// A new deploy reaches every open copy of the app, the installed one too.
// The service worker of the build (vite.config.js: registerType autoUpdate) takes over as soon as a new version is
// downloaded, but the page on screen still runs the code of the old one: without this, a reload showed the old version
// once more (the old service worker answered it), and only the next reload showed the new one.
// - When a new service worker takes over a page that already had one, the app invites to update (components/UpdatingPill).
//   Nobody has to: the page loads again by itself once it is out of sight and nothing in it would be lost. It never does so
//   under somebody's eyes. The first install (no service worker before) changes nothing on screen.
// - When the app comes back on screen (another tab, an installed app reopened from the background), the browser is
//   asked to look for a new version; a page that stays open for days gets it too.
let ready = false;
const listeners = new Set<() => void>();

function setReady(isReady: boolean) {
  ready = isReady;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// True when a reload would bring a newer version
export const useUpdateReady = () => useSyncExternalStore(subscribe, () => ready, () => false);

export function watchServiceWorkerUpdates(sw: ServiceWorkerContainer | undefined = navigator.serviceWorker, doc = document, reload = reloadPage) {
  if (!sw) return () => {};
  const hadController = Boolean(sw.controller);

  function reloadOutOfSight() {
    if (ready && doc.visibilityState === 'hidden' && isPageFree()) reload();
  }

  function handleControllerChange() {
    if (!hadController) return;
    setReady(true);
    reloadOutOfSight();
  }

  function handleVisibility() {
    if (doc.visibilityState !== 'visible') return reloadOutOfSight();
    sw!
      .getRegistration?.()
      .then((registration) => registration?.update())
      .catch(() => {});
    return undefined;
  }

  sw.addEventListener('controllerchange', handleControllerChange);
  doc.addEventListener('visibilitychange', handleVisibility);
  return () => {
    sw.removeEventListener('controllerchange', handleControllerChange);
    doc.removeEventListener('visibilitychange', handleVisibility);
    setReady(false);
  };
}
