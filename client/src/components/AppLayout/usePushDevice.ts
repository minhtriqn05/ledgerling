import { useEffect, useEffectEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.tsx';
import type { LanguageCode } from '../../i18n/languages.ts';
import { pushOwner } from '../../utils/pushState.ts';
import { whenIdle } from '../../utils/whenIdle.ts';

const code = () => import('../../utils/pushDevice.ts');

// Keeps the device signed up for the messages of the server (utils/pushDevice.ts), and goes to the page of a message that was
// pressed while the app is open (public/push-sw.js).
export function usePushDevice() {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { i18n } = useTranslation();
  const language = i18n.language as LanguageCode;
  const userId = user?._id;

  useEffect(() => {
    // Without a yes there is nothing to load
    if (!token || !userId || !pushOwner() || !('PushManager' in window)) return undefined;
    return whenIdle(() => {
      // It is tried again the next time the app is opened
      code().then(({ keepPushGoing }) => keepPushGoing(userId, language)).catch(() => {});
    });
  }, [token, userId, language]);

  const openPage = useEffectEvent(({ data, ports }: MessageEvent) => {
    if (data?.type !== 'open-page') return;
    ports[0]?.postMessage('opened');
    const { pathname, search, hash } = new URL(data.address);
    navigate(pathname + search + hash);
  });
  useEffect(() => {
    const worker = navigator.serviceWorker;
    const listen = (event: MessageEvent) => openPage(event);
    worker?.addEventListener('message', listen);
    return () => worker?.removeEventListener('message', listen);
  }, []);
}
