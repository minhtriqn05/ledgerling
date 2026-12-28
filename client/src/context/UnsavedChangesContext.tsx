import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useBlocker } from 'react-router-dom';
import { lazyPart } from '../components/LazyPart/lazyPart.tsx';
import { holdPage } from '../utils/leaving.ts';

// "You have unsaved changes": a form tells this guard it is dirty with useUnsavedChanges(dirty: boolean). While one is:
//  - leaving for another page inside the app asks first, in a dialog (useBlocker of React Router, it needs a data router: see Root.tsx)
//  - closing or reloading the tab asks too, with the browser's own question (utils/leaving.ts)
// It also makes the back button of a phone close what is open over the page before it leaves the page. (New versions of Chrome do that
// themselves; the others only go back.)
// Without a guard (a unit test of one form) the hook does nothing.

// The sheet or the question in front of all others
const openDialog = () => [...document.querySelectorAll<HTMLDialogElement>('dialog[open]:not([inert])')].at(-1);

const UnsavedQuestion = lazyPart(() => import('./UnsavedQuestion.tsx'));

const UnsavedChangesContext = createContext<{ addDirty: () => () => void } | null>(null);

export function UnsavedChangesGuard({ children }: { children: ReactNode }) {
  const [dirtyCount, setDirtyCount] = useState(0);
  const dirty = dirtyCount > 0;

  const [closesDialog, setClosesDialog] = useState(false); // the last step back was meant for a dialog
  const blocker = useBlocker(({ currentLocation, nextLocation, historyAction }) => {
    const isForDialog = historyAction === 'POP' && openDialog() !== undefined;
    setClosesDialog(isForDialog);
    return isForDialog || (dirty && currentLocation.pathname !== nextLocation.pathname);
  });
  const isAsking = blocker.state === 'blocked' && !closesDialog;

  useEffect(() => {
    if (blocker.state !== 'blocked' || !closesDialog) return;
    blocker.reset();
    // As if somebody had pressed Escape: the dialog knows itself what to ask, and whether it may close now
    openDialog()?.dispatchEvent(new Event('cancel', { cancelable: true }));
  }, [blocker, closesDialog]);

  useEffect(() => (dirty ? holdPage() : undefined), [dirty]);

  const addDirty = useCallback(() => {
    setDirtyCount((count) => count + 1);
    return () => setDirtyCount((count) => count - 1);
  }, []);
  const value = useMemo(() => ({ addDirty }), [addDirty]);

  return (
    <UnsavedChangesContext.Provider value={value}>
      {children}
      {/* When its code cannot be downloaded, the form stays on screen with what was typed */}
      <UnsavedQuestion wanted={isAsking} onFail={() => blocker.reset?.()} isAsking={isAsking} onStay={() => blocker.reset?.()} onLeave={() => blocker.proceed?.()} />
    </UnsavedChangesContext.Provider>
  );
}

// For a form: useUnsavedChanges(name !== savedName). It counts as long as `dirty` is true and the form is on screen.
export function useUnsavedChanges(dirty: boolean) {
  const addDirty = useContext(UnsavedChangesContext)?.addDirty;

  useEffect(() => {
    if (!dirty || !addDirty) return undefined;
    return addDirty();
  }, [dirty, addDirty]);
}
