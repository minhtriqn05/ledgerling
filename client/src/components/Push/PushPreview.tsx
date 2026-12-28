import { useEffect, useEffectEvent, useRef, type PointerEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { notificationText } from '../../utils/notifications.ts';
import Button from '../Button/Button.tsx';
import IconButton from '../IconButton/IconButton.tsx';
import { pushExample } from './examples.ts';
import styles from './PushPreview.module.css';

const SHOWN_MS = 9000;
const FAR_UP = 36; // pixels

// The card follows a finger that pushes it up, and is gone when it was pushed far enough
function useSwipeUp(onClose: () => void) {
  const from = useRef<number | null>(null);
  const move = (event: PointerEvent<HTMLElement>) => (from.current === null ? 0 : Math.min(0, event.clientY - from.current));
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if ((event.target as Element).closest('button')) return;
      from.current = event.clientY;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      event.currentTarget.style.translate = `0 ${move(event)}px`;
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      if (move(event) < -FAR_UP) onClose();
      from.current = null;
      event.currentTarget.style.translate = '';
    },
    onPointerCancel(event: PointerEvent<HTMLElement>) {
      from.current = null;
      event.currentTarget.style.translate = '';
    },
  };
}

interface PushPreviewProps {
  count: number; // which of the examples; as the key too, so that the next one comes in anew
  onClose: () => void;
}

// A drawing of a notification as a phone shows it, where no real one can come (hooks/usePush.ts)
export default function PushPreview({ count, onClose }: PushPreviewProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const swipe = useSwipeUp(onClose);
  const { type, params, link, action } = pushExample(count, t);
  const { title, message } = notificationText({ type, params, title: '', message: '' }, t);

  const close = useEffectEvent(onClose);
  useEffect(() => {
    const timer = setTimeout(() => close(), SHOWN_MS);
    return () => clearTimeout(timer);
  }, []);

  function open() {
    onClose();
    navigate(link);
  }

  return (
    <div className={styles.card} role="status" {...swipe}>
      <div className={styles.head}>
        <img src="/pwa-64x64.png" width="20" height="20" alt="" />
        <b>Ledgerling</b>
        <small>{t('notifications.time.now')}</small>
        <IconButton icon="x" label={t('common.close')} onClick={onClose} />
      </div>
      <strong>{title}</strong>
      <p>{message}</p>
      <Button size="sm" variant="secondary" onClick={open}>{t(`notifications.push.action.${action}`)}</Button>
    </div>
  );
}
