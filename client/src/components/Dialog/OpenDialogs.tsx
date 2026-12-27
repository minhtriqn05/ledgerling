import { Fragment, useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { AnimatePresence } from 'motion/react';
import { useToast } from '../../context/ToastContext.tsx';
import type { DialogProps, Dialogs } from '../../hooks/useDialogs.ts';

// A method, so that each dialog may say what it is opened with: ({ goal }: { goal: Goal | null }, close) => …
type Draw = { draw(what: DialogProps, close: () => void, done: (message: string) => void): ReactNode }['draw'];

// The dialogs of a page that are open (hooks/useDialogs.ts), each drawn by the function that has its name:
//   <OpenDialogs
//     dialogs={dialogs}
//     form={({ goal }, close, done) => <GoalFormDialog goal={goal} onSaved={() => done(t('goals.added'))} onClose={close} />}
//   />
// done(message) closes the dialog too, and says in a toast what was saved.
export default function OpenDialogs({ dialogs, ...draw }: { dialogs: Dialogs } & { [name: string]: Draw | Dialogs }) {
  const toast = useToast();
  // The code of the dialogs has just arrived. A button that was pressed again until then still opens one dialog.
  const [repeated] = useState(() => dialogs.list.slice(0, -1).map(({ id }) => id));
  const closeRepeated = useEffectEvent(() => repeated.forEach(dialogs.close));
  useEffect(() => closeRepeated(), []);
  const open = dialogs.list.filter(({ id }) => !repeated.includes(id));

  return (
    <AnimatePresence>
      {open.map(({ id, name, what }) => {
        const close = () => dialogs.close(id);
        const done = (message: string) => {
          toast.success(message);
          close();
        };
        // With dialogs taken out, the other props are the functions, one for each name the page opens
        return <Fragment key={id}>{(draw as Record<string, Draw>)[name]!(what, close, done)}</Fragment>;
      })}
    </AnimatePresence>
  );
}
