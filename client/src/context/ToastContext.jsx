import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import ToastViewport from '../components/Toast/ToastViewport.jsx';

// Small messages in the corner of the screen ("Transaction added"). Any component can show one.

const ToastContext = createContext(null);

const MAX_TOASTS = 3; // the oldest one is dropped when more arrive
let lastId = 0;
const newToast = (type, message, options) => ({ id: ++lastId, type, message, ...options });

// The same words again take the place of the first ones: "Something went wrong" three times would cover a third of a phone.
// A toast with a button stays: each Undo belongs to its own deletion.
const isRepeated = (old, added) => old.type === added.type && old.message === added.message && !old.action && !added.action;
const withToast = (list, added) => [...list.filter((old) => !isRepeated(old, added)), added].slice(-MAX_TOASTS);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  // options (optional): { duration: ms, action: { label, onClick } }, see components/Toast/Toast.jsx
  const show = useCallback((type, message, options) => {
    const added = newToast(type, message, options);
    setToasts((list) => withToast(list, added));
  }, []);

  // Same object on every render, so components can put it in an effect's dependency list.
  const value = useMemo(
    () => ({
      success: (message, options) => show('success', message, options),
      warning: (message, options) => show('warning', message, options),
      error: (message, options) => show('error', message, options),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

// Usage: const toast = useToast(); toast.success('Category added'); toast.error(getErrorMessage(err));
// With a button: toast.success('Transaction deleted', { duration: 5000, action: { label: 'Undo', onClick: undo } });
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>');
  return context;
}
