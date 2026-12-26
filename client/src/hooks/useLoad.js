import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../api/axios.js';

// Loads data when the component mounts and again whenever `deps` change.
//   const { data, loading, error, reload, refresh, change } = useLoad(() => getMonthlyReport(month), [month]);
// - loading is true from the first render until the first answer (and again after a change of deps or reload()),
//   so the first render already shows "Loading…" and never a flash of an empty state.
// - error is the message to show (from getErrorMessage), or '' when the request worked.
// - reload() runs the request again, e.g. for a "Try again" button.
// - refresh() runs it in the background: no loading state, and if it fails the data on screen stays. For live updates.
//   When it takes the place of a request that was still loading, its failure is shown: nothing else would end the loading.
// - change((data) => newData) shows at once what the page itself just saved, without asking for everything again. While
//   nothing is loaded yet there is nothing to change: the answer that comes has it.
// An outdated answer is ignored: the deps changed while the request was running, or StrictMode ran the effect twice. An
// answer that was asked for before a change() may not know that change yet, so the data is asked for once more.
export function useLoad(loader, deps) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  const [reloadKey, setReloadKey] = useState(0);
  const silentNext = useRef(false);
  const changes = useRef(0);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  const refresh = useCallback(() => {
    silentNext.current = true;
    setReloadKey((key) => key + 1);
  }, []);
  const change = useCallback((update) => {
    changes.current += 1;
    setState((previous) => (previous.data === null ? previous : { ...previous, data: update(previous.data) }));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const silent = silentNext.current;
    silentNext.current = false;
    const changesBefore = changes.current;
    if (!silent) setState((previous) => ({ ...previous, loading: true, error: '' }));
    loader()
      .then((data) => {
        if (cancelled) return;
        if (changes.current === changesBefore) setState({ data, loading: false, error: '' });
        else refresh();
      })
      .catch((err) => {
        if (cancelled) return;
        const failed = { data: null, loading: false, error: getErrorMessage(err) };
        setState((previous) => (silent && !previous.loading ? previous : failed));
      });
    return () => {
      cancelled = true;
    };
    // loader is a new function on every render, so it is left out on purpose: only deps (and reloadKey) decide
    // when to load again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadKey]);

  return { ...state, reload, refresh, change };
}
