import { useSyncExternalStore } from 'react';

// Whether this device shows the notifications while the app is closed. One of:
//   'on'           it does
//   'off'          it could, nobody has asked it yet
//   'blocked'      somebody has said no: only the settings of the browser can change that
//   'install'      an iPhone only does it for an app on its home screen
//   'unsupported'  this browser cannot
// What asks the browser and the server is in pushDevice.ts, which is only loaded when it is needed.
export type PushState = 'on' | 'off' | 'blocked' | 'install' | 'unsupported';

// The name the server has for this device, and the user who said yes on it. After a logout the name is gone and the yes stays:
// when the same person signs in again, the device is there again.
const DEVICE_KEY = 'ledgerling.pushDevice';
const OWNER_KEY = 'ledgerling.pushOwner';

const subscribers = new Set<() => void>();
export function onPushChange(notify: () => void) {
  subscribers.add(notify);
  return () => void subscribers.delete(notify);
}

export const pushDevice = () => localStorage.getItem(DEVICE_KEY);
export const pushOwner = () => localStorage.getItem(OWNER_KEY);

export function keepPushDevice(id: string | null, owner?: string) {
  if (id) localStorage.setItem(DEVICE_KEY, id);
  else localStorage.removeItem(DEVICE_KEY);
  if (owner) localStorage.setItem(OWNER_KEY, owner);
  subscribers.forEach((notify) => notify());
}
export const forgetPushOwner = () => localStorage.removeItem(OWNER_KEY);

const isAppleTouch = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const isInstalled = () => Boolean(window.matchMedia?.('(display-mode: standalone)').matches);

export function pushState(): PushState {
  const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!canPush) return isAppleTouch() && !isInstalled() ? 'install' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' && pushDevice() ? 'on' : 'off';
}

export const usePushState = () => useSyncExternalStore(onPushChange, pushState);
