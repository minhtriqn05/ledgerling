import { useState } from 'react';

// What a dialog is opened with, e.g. { budget }: the page that opens it and the dialog agree on it
export type DialogProps = Record<string, unknown>;
export interface OpenDialog {
  id: number;
  name: string;
  what: DialogProps;
}

let lastId = 0;
const newDialog = (name: string, what: DialogProps = {}): OpenDialog => ({ id: ++lastId, name, what });

// The open dialogs of a page. There can be more than one: a form that is being saved is only out of sight (hooks/useSave.ts)
// and comes back when the API refuses, also when another dialog was opened in the meantime. So each one closes only itself.
//   const dialogs = useDialogs();
//   dialogs.open('form', { budget });   see components/Dialog/OpenDialogs.tsx for the rest
// open and close stay the same functions. A handler of a list takes open out of dialogs first (const { open } = dialogs), which
// is a new object each time a dialog opens or closes: with it, every row would be drawn again.
// any: whether one is open. closeAll: their code could not be downloaded, so none of them can be shown.
// first: the name of a dialog that is open from the start, and what it is opened with.
export function useDialogs(first?: string, what?: DialogProps) {
  const [list, setList] = useState(() => (first ? [newDialog(first, what)] : []));
  const open = (name: string, what?: DialogProps) => setList((current) => [...current, newDialog(name, what)]);
  const close = (id: number) => setList((current) => current.filter((dialog) => dialog.id !== id));
  const closeAll = () => setList([]);
  return { list, any: list.length > 0, open, close, closeAll };
}
export type Dialogs = ReturnType<typeof useDialogs>;
