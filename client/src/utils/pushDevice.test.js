import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getPushKey, removePushDevice, savePushDevice } from '../api/push.ts';
import { deviceName, keepPushGoing, turnOffPush, turnOnPush } from './pushDevice.ts';
import { keepPushDevice, pushDevice, pushOwner, pushState } from './pushState.ts';
import { silencePush } from './silencePush.ts';

vi.mock('../api/push.ts', () => ({ getPushKey: vi.fn(), savePushDevice: vi.fn(), removePushDevice: vi.fn() }));

const KEY = 'AQIDBA'; // the bytes 1, 2, 3, 4
const ADDRESS = 'https://fcm.googleapis.com/fcm/send/abc';

// The push service of a browser, as far as the app sees it
let known;
const subscription = (key) => ({
  options: { applicationServerKey: Uint8Array.from(key).buffer },
  toJSON: () => ({ endpoint: ADDRESS, keys: { p256dh: 'p', auth: 'a' } }),
  unsubscribe: vi.fn(async () => {
    known = null;
  }),
});
const pushManager = {
  getSubscription: async () => known,
  subscribe: vi.fn(async ({ applicationServerKey }) => (known = subscription(applicationServerKey))),
};

function browser({ permission = 'default', answer = 'granted' } = {}) {
  const registration = { pushManager };
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('Notification', {
    permission,
    requestPermission: vi.fn(async function ask() {
      globalThis.Notification.permission = answer;
      return answer;
    }),
  });
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: Promise.resolve(registration), getRegistration: async () => registration } });
}

beforeEach(() => {
  known = null;
  localStorage.clear();
  vi.clearAllMocks();
  getPushKey.mockResolvedValue(KEY);
  savePushDevice.mockResolvedValue({ _id: 'device-1', name: 'Chrome · Android' });
  removePushDevice.mockResolvedValue(null);
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete navigator.serviceWorker;
});

describe('a device that is asked', () => {
  it('is on once the browser and the server said yes', async () => {
    browser();
    expect(pushState()).toBe('off');
    expect(await turnOnPush('user-a', 'vi')).toBe(true);
    expect(savePushDevice).toHaveBeenCalledWith({ endpoint: ADDRESS, keys: { p256dh: 'p', auth: 'a' }, name: deviceName(), language: 'vi' });
    expect(pushState()).toBe('on');
    expect(pushOwner()).toBe('user-a');
  });

  it('is blocked after a no, and the server hears nothing', async () => {
    browser({ answer: 'denied' });
    expect(await turnOnPush('user-a', 'vi')).toBe(false);
    expect(pushState()).toBe('blocked');
    expect(savePushDevice).not.toHaveBeenCalled();
  });

  it('takes a new address when the server has another key now', async () => {
    browser({ permission: 'granted' });
    const old = subscription([9, 9, 9, 9]);
    known = old;
    await turnOnPush('user-a', 'en');
    expect(old.unsubscribe).toHaveBeenCalledOnce();
    expect(pushManager.subscribe).toHaveBeenCalledOnce();

    await turnOnPush('user-a', 'en');
    expect(pushManager.subscribe).toHaveBeenCalledOnce();
  });
});

describe('a device that goes silent', () => {
  beforeEach(() => {
    browser({ permission: 'granted' });
    known = subscription([1, 2, 3, 4]);
    keepPushDevice('device-1', 'user-a');
  });

  it('is taken off the list at a logout, and comes back when the same person signs in', async () => {
    await silencePush();
    expect(removePushDevice).toHaveBeenCalledWith('device-1');
    expect(known).toBeNull();
    expect(pushDevice()).toBeNull();

    await keepPushGoing('user-a', 'en');
    expect(pushDevice()).toBe('device-1');
  });

  it('stops for good when somebody else signs in, and when it is turned off', async () => {
    await keepPushGoing('user-b', 'en');
    expect(pushDevice()).toBeNull();
    expect(pushOwner()).toBeNull();
    expect(savePushDevice).not.toHaveBeenCalled();

    keepPushDevice('device-1', 'user-a');
    await turnOffPush();
    await keepPushGoing('user-a', 'en');
    expect(savePushDevice).not.toHaveBeenCalled();
  });

  it('is silent offline too', async () => {
    removePushDevice.mockRejectedValue(new Error('offline'));
    await silencePush();
    expect(known).toBeNull();
  });
});

describe('what a browser can do', () => {
  it('says "unsupported" without push, and tells an iPhone to put the app on its home screen', () => {
    expect(pushState()).toBe('unsupported');
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1');
    expect(pushState()).toBe('install');
    expect(deviceName()).toBe('Safari · iOS');
    vi.restoreAllMocks();
  });

  it('names a device as its owner would', () => {
    expect(deviceName('Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36')).toBe('Chrome · Android');
    expect(deviceName('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36 Edg/140.0')).toBe('Edge · Windows');
  });
});
