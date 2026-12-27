// The "Get started" card stays on the Dashboard after the first transaction, until its steps are done or it is closed. Only for who
// has begun here: an account from before never sees it again.
const KEY = 'ledgerling.firstSteps';

export const keepFirstSteps = (userId: string) => localStorage.setItem(KEY, userId);
export const hasFirstSteps = (userId: string | undefined) => userId !== undefined && localStorage.getItem(KEY) === userId;
export const endFirstSteps = () => localStorage.removeItem(KEY);
