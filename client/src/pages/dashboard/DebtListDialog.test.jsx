import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import DebtListDialog from './DebtListDialog.tsx';
import { getDebts } from '../../api/debts.ts';
import { queryClient } from '../../data/queryClient.ts';

// The real API client sends HTTP requests; here each test decides what the API answers.
vi.mock('../../api/debts.ts', () => ({ getDebts: vi.fn() }));

// A debt as the API returns it. Each test changes only what it needs.
function makeDebt(person, overrides = {}) {
  return {
    _id: person,
    kind: 'borrow',
    person,
    dueDate: null,
    principal: 5000000,
    paid: 2000000,
    remaining: 3000000,
    status: 'open',
    ...overrides,
  };
}

// What the user owes and is owed, with one debt that is already paid back
const allDebts = [
  makeDebt('Anh Nam'),
  makeDebt('Chị Hoa', { principal: 250000, paid: 0, remaining: 250000 }),
  makeDebt('Bình', { kind: 'lend', principal: 1000000, paid: 400000, remaining: 600000 }),
  makeDebt('Cô Lan', { kind: 'lend', principal: 80000, paid: 0, remaining: 80000 }),
  makeDebt('Dũng', { principal: 700000, paid: 700000, remaining: 0, status: 'settled' }),
];

function renderDialog(kind = 'borrow') {
  const onClose = vi.fn();
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<DebtListDialog kind={kind} onClose={onClose} />} />
        <Route path="/debts" element={<p>Debts page</p>} />
      </Routes>
    </MemoryRouter>
  );
  return { onClose };
}

// The row of one person
const findRow = async (person) => (await screen.findByText(person)).closest('li');

beforeEach(() => {
  getDebts.mockReset();
  // Noon of 24 December 2026 in Vietnam: the days left are counted from there
  vi.useFakeTimers({ now: new Date('2026-12-24T05:00:00.000Z'), toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DebtListDialog', () => {
  // The Dashboard and the Debts page ask for all of them (allDebts in data/queries.ts), and that answer is kept
  it('shows the debts that were loaded before, without a wait', () => {
    queryClient.setQueryData(['debts'], allDebts);
    renderDialog('borrow');

    expect(screen.getByTestId('debt-list-total')).toHaveTextContent(/^3,250,000 ₫$/);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(getDebts).not.toHaveBeenCalled();
  });

  it('lists the open debts still to pay back, with their total', async () => {
    getDebts.mockResolvedValue(allDebts);
    renderDialog('borrow');

    expect(await screen.findByTestId('debt-list-total')).toHaveTextContent(/^3,250,000 ₫$/);
    const dialog = screen.getByRole('dialog', { name: 'Still to pay' });
    expect(screen.getByTestId('debt-list-total').parentElement).toHaveTextContent(/^Total/);
    const rows = within(dialog).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Anh Nam')).toBeInTheDocument();
    expect(within(rows[0]).getByText('2,000,000 ₫ paid back of 5,000,000 ₫')).toBeInTheDocument();
    expect(within(rows[0]).getByText('3,000,000 ₫')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Chị Hoa')).toBeInTheDocument();
    expect(within(rows[1]).getByText('0 ₫ paid back of 250,000 ₫')).toBeInTheDocument();
    expect(getDebts).toHaveBeenCalledTimes(1);
  });

  it('lists the open debts still to collect, with their total', async () => {
    getDebts.mockResolvedValue(allDebts);
    renderDialog('lend');

    expect(await screen.findByTestId('debt-list-total')).toHaveTextContent(/^680,000 ₫$/);
    const dialog = screen.getByRole('dialog', { name: 'Still to collect' });
    const rows = within(dialog).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Bình')).toBeInTheDocument();
    expect(within(rows[0]).getByText('400,000 ₫ collected of 1,000,000 ₫')).toBeInTheDocument();
    expect(within(rows[0]).getByText('600,000 ₫')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Cô Lan')).toBeInTheDocument();
  });

  it.each([
    ['how many days are left', '2027-03-01', 'Due: 1 Mar 2027 · 67 days left'],
    ['that it is due today', '2026-12-24', 'Due: 24 Dec 2026 · Due today'],
    ['how late it is', '2026-12-21', 'Due: 21 Dec 2026 · 3 days overdue'],
  ])('says for a debt with a due date %s', async (_name, day, text) => {
    getDebts.mockResolvedValue([makeDebt('Anh Nam', { dueDate: `${day}T05:00:00.000Z` })]);
    renderDialog();

    expect(within(await findRow('Anh Nam')).getByText(text)).toBeInTheDocument();
  });

  it('says nothing about a due date for a debt that has none', async () => {
    getDebts.mockResolvedValue([makeDebt('Anh Nam')]);
    renderDialog();

    expect(await findRow('Anh Nam')).not.toHaveTextContent('Due');
  });

  it.each([
    ['borrow', 'You owe nothing right now.'],
    ['lend', 'Nobody owes you money right now.'],
  ])('has a sentence instead of a list when there is no open "%s" debt', async (kind, text) => {
    getDebts.mockResolvedValue(allDebts.filter((debt) => debt.kind !== kind));
    renderDialog(kind);

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryByTestId('debt-list-total')).not.toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    // The Debts page is where the first debt is added
    expect(screen.getByRole('button', { name: 'Open Debts' })).toBeInTheDocument();
  });

  it('goes to the Debts page, where a debt is paid back, with "Open Debts"', async () => {
    getDebts.mockResolvedValue(allDebts);
    renderDialog();
    await findRow('Anh Nam');

    await userEvent.click(screen.getByRole('button', { name: 'Open Debts' }));
    expect(screen.getByText('Debts page')).toBeInTheDocument();
  });

  it('closes with the X and with the Close button', async () => {
    getDebts.mockResolvedValue(allDebts);
    const { onClose } = renderDialog();
    await findRow('Anh Nam');

    const [x, closeButton] = screen.getAllByRole('button', { name: 'Close' });
    await userEvent.click(x);
    expect(onClose).toHaveBeenCalledTimes(1);
    await userEvent.click(closeButton);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('says that the debts are loading until the API answers', async () => {
    let answer;
    getDebts.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderDialog();

    expect(screen.getByRole('status')).toHaveTextContent('Loading debts…');
    expect(screen.queryByText('You owe nothing right now.')).not.toBeInTheDocument();

    answer([makeDebt('Anh Nam')]);
    expect(await findRow('Anh Nam')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('says why the debts could not be loaded, and "Try again" asks once more', async () => {
    getDebts.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce([makeDebt('Anh Nam')]);
    renderDialog();

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
    expect(screen.queryByText('You owe nothing right now.')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await findRow('Anh Nam')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(getDebts).toHaveBeenCalledTimes(2);
  });
});
