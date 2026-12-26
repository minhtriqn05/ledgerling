import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DebtCard from './DebtCard.tsx';

// A debt as the API returns it. Each test changes only what it needs.
function makeDebt(overrides = {}) {
  return {
    _id: 'd1',
    kind: 'borrow',
    person: 'Anh Nam',
    dueDate: '2026-12-20T05:00:00.000Z',
    principal: 5000000,
    paid: 2000000,
    remaining: 3000000,
    status: 'open',
    date: '2026-12-01T05:00:00.000Z',
    wallet: { _id: 'w1', name: 'Cash', type: 'cash', color: '#3DB383', archived: false },
    note: 'Motorbike repair',
    payments: 1,
    ...overrides,
  };
}

const settled = { paid: 5000000, remaining: 0, status: 'settled' };

// today is fixed, so the days left never depend on the date the test runs
function renderCard(debt, props = {}) {
  const handlers = { onPay: vi.fn(), onHistory: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  render(<DebtCard debt={debt} today="2026-12-10" {...handlers} {...props} />);
  return handlers;
}

// The value beside a label in the facts of the card: "Wallet" -> "Cash"
const fact = (label) => screen.getByText(label, { selector: 'dt' }).nextElementSibling;

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('DebtCard', () => {
  it('shows a borrowed debt: who lent it, what is left to pay back and what was paid so far', () => {
    renderCard(makeDebt());

    expect(screen.getByRole('heading', { name: 'Anh Nam' })).toBeInTheDocument();
    expect(screen.getByText('Borrowed')).toBeInTheDocument();
    expect(screen.getByText('3,000,000 ₫')).toBeInTheDocument();
    expect(screen.getByText('still to pay back')).toBeInTheDocument();
    expect(screen.getByText('2,000,000 ₫ paid back of 5,000,000 ₫')).toBeInTheDocument();
    expect(screen.getByText('Open')).toBeInTheDocument();
    expect(fact('Borrowed on')).toHaveTextContent('1 Dec 2026');
  });

  it('shows a lent debt in its own words: money to collect, not to pay back', () => {
    renderCard(makeDebt({ kind: 'lend', person: 'Chị Hoa' }));

    expect(screen.getByRole('heading', { name: 'Chị Hoa' })).toBeInTheDocument();
    expect(screen.getByText('Lent')).toBeInTheDocument();
    expect(screen.getByText('still to collect')).toBeInTheDocument();
    expect(screen.getByText('2,000,000 ₫ collected of 5,000,000 ₫')).toBeInTheDocument();
    expect(fact('Lent on')).toHaveTextContent('1 Dec 2026');
    expect(screen.queryByText(/paid back|pay back/i)).not.toBeInTheDocument();
  });

  it.each([
    ['borrow', '40% paid back'],
    ['lend', '40% collected'],
  ])('fills the bar with the share of the debt that was paid (%s)', (kind, share) => {
    renderCard(makeDebt({ kind }));

    const bar = screen.getByRole('progressbar', { name: 'Anh Nam' });
    expect(bar).toHaveAttribute('aria-valuenow', '40');
    // What a screen reader says for the bar
    expect(bar).toHaveAttribute('aria-valuetext', share);
    expect(bar.firstChild).toHaveStyle({ width: '40%' });
  });

  it('starts with an empty bar while nothing was paid', () => {
    renderCard(makeDebt({ paid: 0, remaining: 5000000, payments: 0 }));

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
    expect(screen.getByText('0 ₫ paid back of 5,000,000 ₫')).toBeInTheDocument();
  });

  it.each([
    ['in ten days', '2026-12-20T05:00:00.000Z', '20 Dec 2026 · 10 days left'],
    ['tomorrow', '2026-12-11T05:00:00.000Z', '11 Dec 2026 · 1 day left'],
    ['today', '2026-12-10T05:00:00.000Z', '10 Dec 2026 · Due today'],
    ['yesterday', '2026-12-09T05:00:00.000Z', '9 Dec 2026 · 1 day overdue'],
    ['three days ago', '2026-12-07T05:00:00.000Z', '7 Dec 2026 · 3 days overdue'],
  ])('says when the debt is due and how far that is: %s', (_when, dueDate, text) => {
    renderCard(makeDebt({ dueDate }));

    expect(fact('Due')).toHaveTextContent(text);
  });

  it('counts the days from today in Vietnam, where the day changes 7 hours before UTC', () => {
    // 01:00 on 10 December in Vietnam, still 9 December in UTC
    vi.useFakeTimers({ now: new Date('2026-12-09T18:00:00.000Z'), toFake: ['Date'] });
    renderCard(makeDebt({ dueDate: '2026-12-10T05:00:00.000Z' }), { today: undefined });

    expect(fact('Due')).toHaveTextContent('10 Dec 2026 · Due today');
  });

  it('shows the account and the note', () => {
    renderCard(makeDebt());

    expect(fact('Wallet')).toHaveTextContent('Cash');
    expect(fact('Note')).toHaveTextContent('Motorbike repair');
  });

  it('leaves out the due date, the account and the note of a debt without them', () => {
    renderCard(makeDebt({ dueDate: null, wallet: null, note: '' }));

    expect(fact('Borrowed on')).toBeInTheDocument();
    expect(screen.queryByText('Due')).not.toBeInTheDocument();
    expect(screen.queryByText('Wallet')).not.toBeInTheDocument();
    expect(screen.queryByText('Note')).not.toBeInTheDocument();
  });

  it('shows a settled debt as fully paid, and no longer counts the days to its due date', () => {
    renderCard(makeDebt({ ...settled, dueDate: '2026-12-07T05:00:00.000Z' }));

    expect(screen.getByText('Settled')).toBeInTheDocument();
    expect(screen.queryByText('Open')).not.toBeInTheDocument();
    expect(screen.getByText('0 ₫')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    // It was paid back, so a due date in the past is not late
    expect(fact('Due').textContent).toBe('7 Dec 2026');
    expect(screen.queryByText(/overdue/)).not.toBeInTheDocument();
  });

  it.each([
    ['borrow', 'Pay back', 'Collect'],
    ['lend', 'Collect', 'Pay back'],
  ])('has the button that pays an open debt of its kind (%s)', async (kind, button, otherButton) => {
    const debt = makeDebt({ kind });
    const { onPay } = renderCard(debt);

    expect(screen.queryByRole('button', { name: otherButton })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: button }));
    expect(onPay).toHaveBeenCalledWith(debt);
  });

  it.each(['borrow', 'lend'])('has nothing left to pay on a settled debt, but keeps its other buttons (%s)', (kind) => {
    renderCard(makeDebt({ ...settled, kind }));

    expect(screen.queryByRole('button', { name: /Pay back|Collect/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'History of Anh Nam' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Edit Anh Nam' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Delete Anh Nam' })).toBeEnabled();
  });

  it('passes the debt to the history, edit and delete handlers', async () => {
    const debt = makeDebt();
    const handlers = renderCard(debt);

    await userEvent.click(screen.getByRole('button', { name: 'History of Anh Nam' }));
    expect(handlers.onHistory).toHaveBeenCalledWith(debt);

    await userEvent.click(screen.getByRole('button', { name: 'Edit Anh Nam' }));
    expect(handlers.onEdit).toHaveBeenCalledWith(debt);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Anh Nam' }));
    expect(handlers.onDelete).toHaveBeenCalledWith(debt);
    expect(handlers.onPay).not.toHaveBeenCalled();
  });

  it('locks the buttons that change something while offline, but not the history and the payment, whose form says why', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderCard(makeDebt());

    expect(screen.getByRole('button', { name: 'Pay back' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Edit Anh Nam' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete Anh Nam' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'History of Anh Nam' })).toBeEnabled();
  });
});
