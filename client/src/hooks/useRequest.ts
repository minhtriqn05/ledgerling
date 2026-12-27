import { useState } from 'react';
import { bodyOf, getErrorMessage } from '../api/client.ts';

// One request of a form or a button that stays on the page. (A dialog uses useSave: it closes after a success, and
// it tells a failure in a toast.)
//   const { busy, error, setError, run } = useRequest();
//   run(async () => updateUser(await updateProfile(name)));
// - busy is true while the request runs, to lock the button. leaves: the page goes away after a success (signed in, account
//   deleted), so the button stays locked until then.
// - error says why the request failed, above the button of the form; errorCode is the code of the API for it. (A field that is wrong says so itself: see
//   components/Form/Form.tsx.) Where there is no form, the message goes to a toast instead: run(request, toast.error).
const NO_FAILURE = { error: '', errorCode: '' };

export function useRequest({ leaves = false } = {}) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(NO_FAILURE);
  const setError = (error: string) => setFailure({ error, errorCode: '' });

  async function run(request: () => unknown, showError?: (message: string) => void) {
    setError('');
    setBusy(true);
    try {
      await request();
      if (!leaves) setBusy(false);
    } catch (err) {
      const error = getErrorMessage(err);
      if (showError) showError(error);
      else setFailure({ error, errorCode: bodyOf(err)?.code ?? '' });
      setBusy(false);
    }
  }

  return { busy, ...failure, setError, run };
}
