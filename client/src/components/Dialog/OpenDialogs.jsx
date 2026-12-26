import { Fragment, useEffect, useEffectEvent, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { useToast } from '../../context/ToastContext.jsx';

// The dialogs of a page that are open (hooks/useDialogs.js), each drawn by the function that has its name:
//   <OpenDialogs
//     dialogs={dialogs}
//     form={({ goal }, close, done) => <GoalFormDialog goal={goal} onSaved={() => done(t('goals.added'))} onClose={close} />}
//   />
// done(message) closes the dialog too, and says in a toast what was saved.
export default function OpenDialogs({ dialogs, ...draw }) {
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
        const done = (message) => {
          toast.success(message);
          close();
        };
        return <Fragment key={id}>{draw[name](what, close, done)}</Fragment>;
      })}
    </AnimatePresence>
  );
}
