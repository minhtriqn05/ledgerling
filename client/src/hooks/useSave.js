import { useState } from 'react';
import { getErrorMessage } from '../api/axios.js';
import { useToast } from '../context/ToastContext.jsx';

// One request that saves or deletes something, for a form or an "Are you sure?" dialog.
//   const { saving, error, setError, save } = useSave(onSaved);
//   save(() => createBudget(data));
// - saving is true while the request runs, to lock the buttons. The answer goes to onDone, which closes the dialog, so it
//   stays true after a success.
// - A request that fails says why in a toast and unlocks the form, with everything that was typed still in it.
// - error is the message of the form itself ("Enter an amount"), shown above its buttons.
export function useSave(onDone) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const toast = useToast();

  async function save(request) {
    setError('');
    setSaving(true);
    try {
      onDone(await request());
    } catch (err) {
      toast.error(getErrorMessage(err));
      setSaving(false);
    }
  }

  return { saving, error, setError, save };
}
