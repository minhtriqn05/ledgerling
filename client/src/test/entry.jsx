import { screen, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import EntrySheet from '../components/Entry/EntrySheet.tsx';

// What the tests of the entry sheet have in common: an account with some of everything, and the sheet itself.
// The categories come from the API sorted by name. "Bank loan" is a debt category somebody made.
const categoryOf = (_id, name, type, debtKind = null, system = false) => ({ _id, name, type, debtKind, system, icon: null, color: '#F07D62' });
export const FOOD = categoryOf('food', 'Food', 'expense');
const TRANSPORT = categoryOf('transport', 'Transport', 'expense');
const BANK = categoryOf('bank', 'Bank', 'expense');
const SALARY = categoryOf('salary', 'Salary', 'income');
const INTEREST = categoryOf('interest', 'Interest', 'income');
export const DEBT_CATEGORIES = [
  categoryOf('borrow', 'Borrow', 'debt', 'borrow', true),
  categoryOf('collect', 'Collect debt', 'debt', 'collect', true),
  categoryOf('lend', 'Lend', 'debt', 'lend', true),
  categoryOf('repay', 'Repay debt', 'debt', 'repay', true),
];
export const CATEGORIES = [FOOD, TRANSPORT, BANK, SALARY, INTEREST, ...DEBT_CATEGORIES];
export const OWN_REPAY = categoryOf('loan', 'Bank loan', 'debt', 'repay');
export const OWN_BORROW = categoryOf('family', 'Family', 'debt', 'borrow');

export const CASH = { _id: 'cash', name: 'Cash', isDefault: true, archived: false, balance: 1000000, saved: 0, available: 1000000 };
const VCB = { _id: 'vcb', name: 'Vietcombank', isDefault: false, archived: false, balance: 9000000, saved: 0, available: 9000000 };
const OLD_CARD = { _id: 'old', name: 'Old card', isDefault: false, archived: true, balance: 0, saved: 0, available: 0 };
export const WALLETS = [VCB, CASH, OLD_CARD];

const debtOf = (_id, kind, person, principal, paid, more) => ({
  _id, kind, person, principal, paid, remaining: principal - paid, status: principal > paid ? 'open' : 'settled', date: '2026-10-01T05:00:00.000Z', wallet: CASH, ...more,
});
// The API lists every debt, also the settled ones
export const NAM = debtOf('nam', 'borrow', 'Anh Nam', 5000000, 2000000);
export const HOA = debtOf('hoa', 'borrow', 'Chị Hoa', 800000, 0, { wallet: VCB });
export const LAN = debtOf('lan', 'lend', 'Lan', 1500000, 0);
const TUAN = debtOf('tuan', 'borrow', 'Tuấn', 1000000, 1000000);
export const DEBTS = [NAM, HOA, LAN, TUAN];

export const LAPTOP = {
  _id: 'laptop', name: 'New laptop', targetAmount: 3000000, savedAmount: 600000, remaining: 2400000, completed: false,
  wallets: [{ wallet: { _id: 'cash', name: 'Cash' }, saved: 500000 }, { wallet: { _id: 'vcb', name: 'Vietcombank' }, saved: 100000 }],
};
export const TRIP = { _id: 'trip', name: 'Trip', targetAmount: 2000000, savedAmount: 0, remaining: 2000000, completed: false, wallets: [] };

// Today is 28 October in Vietnam (01:30), while it is still the 27th in UTC. Only the clock stands still.
export const standStill = () => vi.useFakeTimers({ now: new Date('2026-10-27T18:30:00.000Z'), toFake: ['Date'] });

export function renderSheet(options = {}) {
  const onClose = vi.fn();
  render(
    <MemoryRouter>
      <EntrySheet onClose={onClose} {...options} />
    </MemoryRouter>
  );
  // No pause between two keys: the forms of these tests are filled in many times
  return { onClose, user: userEvent.setup({ delay: null }) };
}

// The sheet once what it offers is there: this button is one of it
export async function openSheet(options, offered = 'Food') {
  const sheet = renderSheet(options);
  await screen.findByRole('button', { name: offered });
  return sheet;
}

export const button = (name) => screen.getByRole('button', { name });
export const group = (name) => within(screen.getByRole('group', { name }));
export const namesIn = (name) => group(name).getAllByRole('button').map((one) => one.textContent);
export const chosenIn = (name) => group(name).queryAllByRole('button', { pressed: true }).map((one) => one.textContent);
// By role: the label also holds the sign of the currency, which only the eye gets
export const amountBox = (name = 'Amount', area = screen) => area.getByRole('textbox', { name });
export const noteBox = () => screen.getByLabelText('Note');
export const refusal = (code, message, status = 400) => ({ response: { status, data: { code, message } } });
