import { useEffect } from 'react';
import Icon from '../Icon.tsx';
import type { ToastMessage } from './toastTypes.ts';
import styles from './Toast.module.css';

export const DEFAULT_DURATION = 3000; // ms before a toast hides itself

// One small message. toast = { id, type: 'success' | 'warning' | 'error', message, duration?, action? }.
// action = { label, onClick }: a button next to the message ("Undo"). Clicking it runs onClick and closes the toast.
// Errors use role="alert" (read out at once), the others role="status" (read out politely).
// onDismiss(id) must keep the same identity between renders, or the timer would restart.
export default function Toast({ toast, onDismiss }: { toast: ToastMessage; onDismiss: (id: number) => void }) {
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
    <div className={styles.toast} data-type={type} role={type === 'error' ? 'alert' : 'status'}>
      {type !== 'success' && <Icon name="alert" size={18} />}
      <p className={styles.message}>{message}</p>
      {action && (
        <button type="button" className={styles.action} onClick={handleAction}>
          {action.label}
        </button>
      )}
    </div>
  );
}
