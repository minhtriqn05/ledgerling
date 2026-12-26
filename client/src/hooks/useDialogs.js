import { useState } from 'react';

let lastId = 0;
const newDialog = (name, what = {}) => ({ id: ++lastId, name, what });

// The open dialogs of a page. There can be more than one: a form that is being saved is only out of sight (hooks/useSave.js)
// and comes back when the API refuses, also when another dialog was opened in the meantime. So each one closes only itself.
//   const dialogs = useDialogs();
//   dialogs.open('form', { budget });   see components/Dialog/OpenDialogs.jsx for the rest
// open and close stay the same functions. A handler of a list takes open out of dialogs first (const { open } = dialogs), which
// is a new object each time a dialog opens or closes: with it, every row would be drawn again.
// any: whether one is open. closeAll: their code could not be downloaded, so none of them can be shown.
// first: the name of a dialog that is open from the start.
export function useDialogs(first) {
  const [list, setList] = useState(() => (first ? [newDialog(first)] : []));
  const open = (name, what) => setList((current) => [...current, newDialog(name, what)]);
  const close = (id) => setList((current) => current.filter((dialog) => dialog.id !== id));
  const closeAll = () => setList([]);
  return { list, any: list.length > 0, open, close, closeAll };
}
