import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { bodyOf, getErrorMessage } from '../api/client.ts';
import { testPushDevice } from '../api/push.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import type { LanguageCode } from '../i18n/languages.ts';
import { pushDevice, usePushState } from '../utils/pushState.ts';

const code = () => import('../utils/pushDevice.ts');

// The notifications of this device (utils/pushState.ts), and what a press can do with them. The demo account belongs to all its
// visitors, so no device is signed up for it. There, and in a browser that has none, a press shows a drawing of one
// (components/Push/PushPreview.tsx): `example` counts them, 0 while none is shown.
export function usePush() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const toast = useToast();
  const ownState = usePushState();
  const state = user?.isDemo ? 'demo' : ownState;
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState({ count: 0, isOpen: false });
  const isReal = state === 'on' || state === 'off' || state === 'blocked';

  async function run(task: () => Promise<unknown>) {
    setBusy(true);
    await task().catch((error: unknown) => toast.error(getErrorMessage(error)));
    setBusy(false);
  }

  async function signUp() {
    const { turnOnPush } = await code();
    const isOn = await turnOnPush(user!._id, i18n.language as LanguageCode);
    if (!isOn) toast.warning(t('notifications.push.refused'));
    return isOn;
  }

  async function send() {
    if (state !== 'on' && !(await signUp())) return;
    await testPushDevice(pushDevice()!).catch(async (error: unknown) => {
      // The server does not know this device any more
      if (bodyOf(error)?.code !== 'DEVICE_NOT_FOUND' || !(await signUp())) throw error;
      await testPushDevice(pushDevice()!);
    });
    toast.success(t('notifications.push.sent'));
  }

  const draw = () => setShown(({ count }) => ({ count: count + 1, isOpen: true }));

  return {
    state,
    busy,
    example: shown.isOpen ? shown.count : 0,
    closeExample: () => setShown(({ count }) => ({ count, isOpen: false })),
    // The browser asks only somebody who has not said yes or no yet
    ask: () => {
      if (state === 'off' && Notification.permission === 'default') void run(signUp);
    },
    turnOn: () => (isReal ? run(signUp) : draw()),
    turnOff: () => run(async () => (await code()).turnOffPush()),
    test: () => (isReal ? run(send) : draw()),
  };
}
