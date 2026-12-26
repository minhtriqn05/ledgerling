import { useState } from 'react';
import { getErrorMessage } from '../api/client.js';

// One request of a form or a button that stays on the page. (A dialog uses useSave: it closes after a success, and
// it tells a failure in a toast.)
//   const { busy, error, setError, run } = useRequest();
//   run(async () => updateUser(await updateProfile(name)));
// - busy is true while the request runs, to lock the button. leaves: the page goes away after a success (signed in, account
//   deleted), so the button stays locked until then.
// - error says why the request failed, above the button of the form. (A field that is wrong says so itself: see
//   components/Form/Form.jsx.) Where there is no form, the message goes to a toast instead: run(request, toast.error).
export function useRequest({ leaves = false } = {}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(request, showError = setError) {
    setError('');
    setBusy(true);
    try {
      await request();
      if (!leaves) setBusy(false);
    } catch (err) {
      showError(getErrorMessage(err));
      setBusy(false);
    }
  }

  return { busy, error, setError, run };
}
