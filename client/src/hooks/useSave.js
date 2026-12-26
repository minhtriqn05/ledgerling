import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';

const RETRY_TOAST_MS = 10000;

// The page of the form was left before the API answered
function useIsHere() {
  const isHere = useRef(false);
  useEffect(() => {
    isHere.current = true;
    return () => {
      isHere.current = false;
    };
  }, []);
  return isHere;
}

// form: { start, onDone, failed } of the hook below. It is used again when somebody presses "Try again".
async function send(form, request, show) {
  form.start(Boolean(show));
  let takeBack;
  try {
    takeBack = show?.();
    form.onDone(await request());
  } catch (err) {
    takeBack?.();
    form.failed(err, () => send(form, request, show));
  }
}

// One request that saves or deletes something, for a form or an "Are you sure?" dialog.
//   const { saving, away, save } = useSave(onSaved);
//   save(() => updateBudget(id, amount), () => changeIn(['budgets'], id, { amount }));
// - The second function is optional: it shows the change at once and returns what takes it back (data/patch.js). The dialog
//   goes out of sight then (away), and comes back with everything that was typed when the request fails.
// - saving is true while the request runs, to lock the buttons. The answer goes to onDone, which closes the dialog, so it
//   stays true after a success.
// - A request that fails says why in a toast and unlocks the form. When the form is gone, because its page was left, the
//   toast says that something was not saved, and tries again when it is asked to. An answer of the API that says no would be
//   the same the second time.
// What is wrong with the fields is not its business: see components/Form/Form.jsx.
export function useSave(onDone) {
  const [saving, setSaving] = useState(false);
  const [away, setAway] = useState(false);
  const isHere = useIsHere();
  const toast = useToast();
  const { t } = useTranslation();

  function sayNotSaved(err, tryAgain) {
    const refused = err.response?.status < 500;
    const again = { duration: RETRY_TOAST_MS, action: { label: t('common.tryAgain'), onClick: tryAgain } };
    toast.error(t('common.notSaved', { reason: getErrorMessage(err) }), refused ? undefined : again);
  }

  function start(outOfSight) {
    setSaving(true);
    setAway(outOfSight);
  }
  function failed(err, tryAgain) {
    if (isHere.current) toast.error(getErrorMessage(err));
    else sayNotSaved(err, tryAgain);
    setAway(false);
    setSaving(false);
  }
  const save = (request, show) => send({ start, onDone, failed }, request, show);

  return { saving, away, save };
}
