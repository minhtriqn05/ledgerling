import { createDebt } from '../../api/debts.ts';
import { addContribution } from '../../api/goals.ts';
import { createTransaction, updateTransaction, type NewTransaction } from '../../api/transactions.ts';
import type { Category, CategorySummary, Debt, Goal, Transaction, Wallet, WalletSummary } from '../../api/types.ts';
import { seenVersion } from '../../api/versions.ts';
import { debtsInOrder, goalsInOrder } from '../../data/order.ts';
import { changeIn, joined, savedIn } from '../../data/patch.ts';
import { allDebts, allGoals, allWallets } from '../../data/queries.ts';
import { savedPayment } from '../../data/transactions.ts';
import { added, edited } from '../../outbox/actions.ts';
import type { Row } from '../../outbox/entry.ts';
import { fromDateInput, toDateInput } from '../../utils/vnDate.ts';
import { availableIn } from '../../utils/wallets.ts';
import { isLoan, isPayment, type DebtEntry } from './entryKinds.ts';
import type { EntryFields } from './useEntryFields.ts';

// How each kind of entry is saved: { send, show } for save() of hooks/useSave.ts. show() puts it on the screen before the API has
// answered, and returns what takes it back.
export interface Chosen {
  fields: EntryFields;
  category?: CategorySummary & Partial<Pick<Category, 'type' | 'debtKind'>>;
  wallet?: Wallet;
  goal?: Goal;
  debt?: Debt;
  own?: Transaction;
}
interface Request {
  show?: () => () => void;
  send: () => Promise<{ _id?: string; waiting?: boolean; completed?: boolean }>;
}
// Shows a list where the row is. The page that has the list gives it.
export type OnShow = (row: Row) => () => void;

// As the API wants it. An edit sends the day only when it changed, so an untouched one keeps its time, and the debt only when the
// payment moves to another one.
function bodyOf({ categoryId, debtId, walletId, amount, date, note, tags, kind }: EntryFields, own?: Transaction) {
  const body: NewTransaction = { categoryId, amount: Number(amount), note: note.trim(), tags };
  if (walletId) body.walletId = walletId;
  if (isPayment(kind) && debtId !== own?.debt?._id) body.debtId = debtId;
  if (!own || date !== toDateInput(own.date)) body.date = fromDateInput(date);
  return body;
}

// An income, an expense or a transaction of a debt. A usual one can wait on the device; what is left of a debt only the API knows.
function transactionRequest({ fields, category, wallet, debt, own }: Chosen, onShow?: OnShow): Request {
  const body = bodyOf(fields, own);
  const type = own?.type === 'debt' || isPayment(fields.kind) ? 'debt' : (fields.kind as 'expense' | 'income');
  const row = {
    ...own, ...body, type, category: category!, wallet: wallet ?? own?.wallet, debt: debt ?? own?.debt,
    debtKind: type === 'debt' ? (fields.kind as DebtEntry) : null,
  } as Partial<Transaction> & Pick<Transaction, 'type' | 'category'>;
  const ask = () => (own ? updateTransaction(own._id, { ...body, version: seenVersion(own) }) : createTransaction(body));
  const local = () => (own ? edited(own, row as Partial<Row>, body) : added(row as Parameters<typeof added>[0], body));
  const { show, send } = type === 'debt' ? savedPayment(row, ask) : local();
  return { send, show: () => joined(show(), onShow?.(row as Row) ?? (() => {})) };
}

const nowIn = (wallets: Goal['wallets'], wallet: WalletSummary, more: number) => {
  const known = wallets.some((held) => held.wallet._id === wallet._id);
  const next = known ? wallets.map((held) => (held.wallet._id === wallet._id ? { ...held, saved: held.saved + more } : held)) : [...wallets, { wallet, saved: more }];
  return next.filter(({ saved }) => saved > 0);
};

// Money that is set aside stays in its wallet, but it cannot be used there any more
function savingRequest({ fields: { kind, amount, walletId, note, date }, goal, wallet }: Chosen): Request {
  const more = kind === 'withdraw' ? -Number(amount) : Number(amount);
  const { _id, savedAmount, targetAmount, wallets } = goal!;
  const saved = savedAmount + more;
  const { send } = savedIn<Goal>(allGoals.key, goal!, () => addContribution(_id, { amount: more, walletId, note: note.trim(), date }), goalsInOrder);

  function show() {
    const changes: Partial<Goal> = { savedAmount: saved, remaining: Math.max(targetAmount - saved, 0) };
    if (!wallet) return changeIn<Goal>(allGoals.key, _id, changes);
    const money = { available: availableIn(wallet) - more, saved: (wallet.saved ?? 0) + more };
    return joined(
      changeIn<Goal>(allGoals.key, _id, { ...changes, wallets: nowIn(wallets, wallet, more) }),
      changeIn<Wallet>(allWallets.key, wallet._id, money)
    );
  }
  return { send, show };
}

// Money that is borrowed or lent starts a debt; its first transaction is made by the API
function loanRequest({ fields, category, wallet }: Chosen): Request {
  const { person, date, dueDate, note, walletId, amount } = fields;
  const kind = fields.kind as Debt['kind'];
  const body = { kind, person: person.trim(), amount: Number(amount), note: note.trim(), dueDate: dueDate || null, date: fromDateInput(date) };
  const chosen = { ...(walletId && { walletId }), ...(category && { categoryId: category._id }) };
  const row = { ...body, principal: body.amount, paid: 0, remaining: body.amount, status: 'open', payments: 0, lastPaymentDate: null, wallet };
  return savedIn<Debt>(allDebts.key, row as Partial<Debt>, () => createDebt({ ...body, ...chosen }), debtsInOrder) as Request;
}

export function requestOf(chosen: Chosen, onShow?: OnShow): Request {
  const { kind } = chosen.fields;
  if (kind === 'deposit' || kind === 'withdraw') return savingRequest(chosen);
  if (isLoan(kind) && !chosen.own) return loanRequest(chosen);
  return transactionRequest(chosen, onShow);
}
