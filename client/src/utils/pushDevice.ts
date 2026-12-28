import { getPushKey, savePushDevice } from '../api/push.ts';
import type { LanguageCode } from '../i18n/languages.ts';
import { forgetPushOwner, keepPushDevice, pushOwner, pushState } from './pushState.ts';
import { silencePush } from './silencePush.ts';

// Signs this device up for the messages of the server and off again (utils/pushState.ts says what it is now).

// "Chrome · Android": how its owner would call it
const BROWSERS: [RegExp, string][] = [[/Edg/, 'Edge'], [/OPR/, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']];
const SYSTEMS: [RegExp, string][] = [[/Android/, 'Android'], [/iPhone|iPad|iPod/, 'iOS'], [/Windows/, 'Windows'], [/Mac/, 'macOS'], [/CrOS/, 'ChromeOS'], [/Linux/, 'Linux']];
export function deviceName(userAgent = navigator.userAgent) {
  const find = (list: [RegExp, string][]) => list.find(([pattern]) => pattern.test(userAgent))?.[1];
  return [find(BROWSERS), find(SYSTEMS)].filter(Boolean).join(' · ');
}

const bytesOf = (base64url: string) => Uint8Array.from(atob(base64url.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0));
const isSame = (one: ArrayBuffer | null | undefined, other: Uint8Array) => Boolean(one) && new Uint8Array(one!).every((byte, i) => byte === other[i]);

// A yes belongs to one key: when the server has another one now, the device says it again
async function subscribe() {
  const { pushManager } = await navigator.serviceWorker.ready;
  const key = bytesOf(await getPushKey());
  const known = await pushManager.getSubscription();
  if (known && isSame(known.options.applicationServerKey, key)) return known;
  await known?.unsubscribe();
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

async function signUp(userId: string, language: LanguageCode) {
  const { endpoint, keys } = (await subscribe()).toJSON();
  const { _id } = await savePushDevice({ endpoint: endpoint!, keys: { p256dh: keys!.p256dh!, auth: keys!.auth! }, name: deviceName(), language });
  keepPushDevice(_id, userId);
}

// Has to be called by a press: a browser only asks its question then. Answers whether the device is on now.
export async function turnOnPush(userId: string, language: LanguageCode) {
  const answer = await Notification.requestPermission();
  if (answer === 'granted') await signUp(userId, language);
  else keepPushDevice(null);
  return pushState() === 'on';
}

export async function turnOffPush() {
  forgetPushOwner();
  await silencePush();
}

// Each time the app is opened, gets a new token or another language: the server forgets a device that was signed out
// everywhere, and a browser may have changed the address. Somebody else is signed in now: the device is silent.
export async function keepPushGoing(userId: string, language: LanguageCode) {
  if (pushOwner() === null) return;
  if (pushOwner() !== userId) await turnOffPush();
  else if (Notification.permission === 'granted') await signUp(userId, language);
}
