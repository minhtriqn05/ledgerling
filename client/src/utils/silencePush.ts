import { removePushDevice } from '../api/push.ts';
import { keepPushDevice, pushDevice } from './pushState.ts';

// Whoever uses this device next must not read what is meant for the one who logs out. The server is told at once, while the
// request still has the token. Offline it does not hear of it, and nothing arrives all the same: the service that carries the
// messages refuses the next one.
export async function silencePush() {
  const id = pushDevice();
  if (!id) return;
  const told = removePushDevice(id);
  keepPushDevice(null);
  const registration = await navigator.serviceWorker?.getRegistration();
  await Promise.allSettled([told, registration?.pushManager?.getSubscription().then((known) => known?.unsubscribe())]);
}
