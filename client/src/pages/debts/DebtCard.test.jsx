import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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

// today is fixed, so the days left never depend on the date the test runs
function renderCard(debt, props = {}) {
  const handlers = { onPay: vi.fn(), onHistory: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  render(<DebtCard debt={debt} today="2026-12-10" {...handlers} {...props} />);
  return handlers;
}

// The menu of a right click on the card
function openMenu() {
  fireEvent.contextMenu(screen.getByTestId('debt-card'));
  return screen.getAllByRole('menuitem');
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('DebtCard', () => {
  it.each([
    ['borrow', '2,000,000 ₫ paid back of 5,000,000 ₫'],
    ['lend', '2,000,000 ₫ collected of 5,000,000 ₫'],
  ])('shows who it is, what is left and what was paid so far, in the words of its kind (%s)', (kind, paid) => {
    renderCard(makeDebt({ kind }));

    expect(screen.getByRole('article', { name: 'Anh Nam' })).toHaveAttribute('data-kind', kind);
    expect(screen.getByRole('heading', { name: 'Anh Nam' })).toBeInTheDocument();
    expect(screen.getByText('3,000,000 ₫')).toBeInTheDocument();
    expect(screen.getByText(paid)).toBeInTheDocument();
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
    ['in ten days', '2026-12-20T05:00:00.000Z', 'Due 20 Dec', '10 days left'],
    ['tomorrow', '2026-12-11T05:00:00.000Z', 'Due 11 Dec', '1 day left'],
    ['today', '2026-12-10T05:00:00.000Z', 'Due 10 Dec', 'Due today'],
    ['yesterday', '2026-12-09T05:00:00.000Z', 'Due 9 Dec', '1 day overdue'],
    ['three days ago', '2026-12-07T05:00:00.000Z', 'Due 7 Dec', '3 days overdue'],
  ])('says when the debt is due and how far that is: %s', (_when, dueDate, day, far) => {
    vi.useFakeTimers({ now: new Date('2026-12-10T05:00:00.000Z'), toFake: ['Date'] });
    renderCard(makeDebt({ dueDate }));

    expect(screen.getByText(day)).toBeInTheDocument();
    expect(screen.getByText(far)).toBeInTheDocument();
  });

  it('counts the days from today in Vietnam, where the day changes 7 hours before UTC', () => {
    // 01:00 on 10 December in Vietnam, still 9 December in UTC
    vi.useFakeTimers({ now: new Date('2026-12-09T18:00:00.000Z'), toFake: ['Date'] });
    renderCard(makeDebt({ dueDate: '2026-12-10T05:00:00.000Z' }), { today: undefined });

    expect(screen.getByText('Due today')).toBeInTheDocument();
  });

  it('says when no day was agreed', () => {
    renderCard(makeDebt({ dueDate: null }));

    expect(screen.getByText('No date agreed')).toBeInTheDocument();
    expect(screen.queryByText(/^Due/)).not.toBeInTheDocument();
  });

  it.each([
    ['borrow', 'Pay back', 'Collect'],
    ['lend', 'Collect', 'Pay back'],
  ])('has the button that pays an open debt of its kind (%s)', async (kind, button, otherButton) => {
    const debt = makeDebt({ kind });
    const { onPay } = renderCard(debt);

    expect(screen.queryByRole('button', { name: new RegExp(otherButton) })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: `${button}: Anh Nam` }));
    expect(onPay).toHaveBeenCalledWith(debt);
  });

  it('opens everything about the debt with a press on the name', async () => {
    const debt = makeDebt();
    const { onHistory } = renderCard(debt);
    await userEvent.click(screen.getByRole('button', { name: 'Anh Nam' }));
    expect(onHistory).toHaveBeenCalledWith(debt);
  });

  it('has everything else in the menu of a right click', async () => {
    const debt = makeDebt();
    const handlers = renderCard(debt);
    expect(openMenu().map((item) => item.textContent)).toEqual(['Pay back', 'History', 'Edit', 'Delete']);

    await userEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    expect(handlers.onEdit).toHaveBeenCalledWith(debt);
    openMenu();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(handlers.onDelete).toHaveBeenCalledWith(debt);
    openMenu();
    await userEvent.click(screen.getByRole('menuitem', { name: 'History' }));
    expect(handlers.onHistory).toHaveBeenCalledWith(debt);
    expect(handlers.onPay).not.toHaveBeenCalled();
  });

  it('locks everything that changes something while offline, but not the history', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderCard(makeDebt());

    expect(screen.getByRole('button', { name: 'Pay back: Anh Nam' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Anh Nam' })).toBeEnabled();
    expect(openMenu().filter((item) => !item.disabled).map((item) => item.textContent)).toEqual(['History']);
  });
});
