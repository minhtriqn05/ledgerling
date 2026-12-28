import { useTranslation } from 'react-i18next';
import type { usePush } from '../../hooks/usePush.ts';
import styles from './PushNote.module.css';

// Why no notification can come to this device, and what helps. Nothing while it is on or can be turned on.
export default function PushNote({ state }: { state: ReturnType<typeof usePush>['state'] }) {
  const { t } = useTranslation();
  if (state === 'on' || state === 'off') return null;
  return <p className={styles.note}>{t(`notifications.push.${state}`)}</p>;
}
