import { queryClient } from './queryClient.ts';

// Whether the account has a transaction, as the answer to signing in said it. At that moment nothing else is known yet, and
// the Dashboard of a new account shows the first steps instead of the charts: it does so from its first moment on.
const STARTED = ['started'];

export const keepStarted = (hasTransactions: boolean | undefined) => queryClient.setQueryData(STARTED, hasTransactions);

// Nobody said it (an app that was opened again, an older API): nearly every account has some
export const isStarted = () => queryClient.getQueryData<boolean>(STARTED) ?? true;
