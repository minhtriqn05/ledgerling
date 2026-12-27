import api, { bodyOf } from '../api/client.ts';
import { loginDemo, type Session } from '../api/auth.ts';
import { holdRequests } from '../api/hold.ts';
import type { AnswerOf, Category, Wallet } from '../api/types.ts';
import { allCategories, allWallets } from '../data/queries.ts';
import { queryClient } from '../data/queryClient.ts';
import { answersOwner } from '../data/storage.ts';
import { loadPackedDemo, showPackedDemo, type PackedDemo } from '../demo/packedDemo.ts';
import { handOverOutbox } from '../outbox/outbox.ts';
import type { Entry } from '../outbox/entry.ts';
import { noteDemoWaits } from './demoWaits.ts';

// "Try the demo" before the server is awake: the app opens with the packed numbers, takes new transactions, and becomes the real demo
// account as soon as the server answers. Loaded only when the server has not answered at once (useSignIn.ts).

const TRY_AGAIN_MS = 5000;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Named = { _id: string; name: string };
// The category or the wallet of the real account that has the same name as the packed one
function sameIn(real: Named[], packed: Named[] | undefined, id: string | undefined) {
  const name = packed?.find(({ _id }) => _id === id)?.name;
  return real.find((item) => item.name === name);
}

// The packed account has ids of its own. What was added meanwhile gets those of the real one; what has no match there is refused by
// the API, and the visitor then sees it with the others that need a decision.
function toRealAccount({ categories, wallets }: { categories: Category[]; wallets: Wallet[] }) {
  const packedCategories = queryClient.getQueryData<Category[]>(allCategories.key);
  const packedWallets = queryClient.getQueryData<Wallet[]>(allWallets.key);
  return (entry: Entry): Entry => {
    if (entry.kind !== 'create') return entry;
    const category = sameIn(categories, packedCategories, entry.body.categoryId);
    const wallet = sameIn(wallets, packedWallets, entry.body.walletId);
    return {
      ...entry,
      after: { ...entry.after, category: { ...entry.after.category, ...category }, wallet: { ...entry.after.wallet, ...wallet } } as Entry['after'] & object,
      body: { ...entry.body, ...(category && { categoryId: category._id }), ...(wallet && { walletId: wallet._id }) },
    };
  };
}

async function askForRealAccount({ token }: Session) {
  const headers = { Authorization: `Bearer ${token}` };
  const { data } = await api.get<{ data: Required<Pick<AnswerOf<'GET /lookups'>, 'categories' | 'wallets'>> }>('/lookups', {
    params: { lists: 'categories,wallets' }, headers,
  });
  return toRealAccount(data.data);
}

// Waits as long as it takes. A server that says no (the account is not there) ends it. null: the visitor has left the demo.
async function waitForServer(first: Promise<Session>, isStillOpen: () => boolean) {
  for (let request = first; isStillOpen(); request = loginDemo()) {
    try {
      const session = await request;
      const change = isStillOpen() && (await askForRealAccount(session));
      if (!change || !isStillOpen()) return null;
      await handOverOutbox(session.user._id, change);
      return session;
    } catch (error) {
      if (bodyOf(error)?.code) throw error;
    }
    await pause(TRY_AGAIN_MS);
  }
  return null;
}

interface Doors {
  enter: (demo: PackedDemo) => void;
  save: (session: Session) => void;
  leave: () => void;
}

// first: the request that is on its way. The answer is whether the app is open; if not, the page waits for the server.
export async function openEarlyDemo(first: Promise<Session>, isWanted: () => boolean, { enter, save, leave }: Doors) {
  const demo = await loadPackedDemo();
  if (!demo || !isWanted()) return false;
  const letGo = holdRequests();
  // Until then everything on this device belongs to the packed account
  const isStillOpen = () => answersOwner() === demo.user._id;
  enter(demo);
  showPackedDemo(demo);
  noteDemoWaits(true);

  waitForServer(first, isStillOpen)
    .then((session) => session && save(session))
    .catch(() => isStillOpen() && leave())
    .finally(() => {
      noteDemoWaits(false);
      letGo();
    });
  return true;
}
