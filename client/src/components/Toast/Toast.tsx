import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from '../Icon.tsx';
import IconButton from '../IconButton/IconButton.tsx';
import type { ToastMessage } from './toastTypes.ts';
import styles from './Toast.module.css';

export const DEFAULT_DURATION = 3000; // ms before a toast hides itself

// One small message. toast = { id, type: 'success' | 'warning' | 'error', message, duration?, action? }.
// action = { label, onClick }: a button next to the message ("Undo"). Clicking it runs onClick and closes the toast.
// Errors use role="alert" (read out at once), the others role="status" (read out politely).
// onDismiss(id) must keep the same identity between renders, or the timer would restart.
export default function Toast({ toast, onDismiss }: { toast: ToastMessage; onDismiss: (id: number) => void }) {
  const { t } = useTranslation();
  const { id, type, message, duration = DEFAULT_DURATION, action } = toast;

  useEffect(() => {
    const timer = setTimeout(() => onDismiss(id), duration);
    return () => clearTimeout(timer);
  }, [id, duration, onDismiss]);

  function handleAction() {
    action!.onClick(); // only the button of an action calls this
    onDismiss(id);
  }

  return (
    <div className={`${styles.toast} ${styles[type] ?? ''}`} role={type === 'error' ? 'alert' : 'status'}>
      <span className={styles.tile}>
        <Icon name={type === 'success' ? 'check' : 'alert'} size={18} />
      </span>
      <p className={styles.message}>{message}</p>
      {action && (
        <button type="button" className={styles.action} onClick={handleAction}>
          {action.label}
        </button>
      )}
      <IconButton icon="x" size={16} label={t('common.closeMessage')} onClick={() => onDismiss(id)} />
    </div>
  );
}
