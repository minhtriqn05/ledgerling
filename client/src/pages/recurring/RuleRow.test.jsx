import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RuleRow from './RuleRow.tsx';

// A rule as the API returns it. Each test changes only what it needs.
function makeRule(overrides = {}) {
  return {
    _id: 'r1',
    category: { _id: 'c1', name: 'Bills', color: '#F19A52', type: 'expense' },
    amount: 3500000,
    note: 'Rent',
    frequency: 'monthly',
    startDate: '2026-08-31T05:00:00.000Z',
    nextRunDate: '2026-11-30T05:00:00.000Z',
    endDate: null,
    active: true,
    ended: false,
    ...overrides,
  };
}

function renderRow(rule) {
  const handlers = { onToggle: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  render(<RuleRow rule={rule} {...handlers} />);
  return handlers;
}

const row = () => screen.getByTestId('rule-row');
// A right click on the row opens the menu with everything that can be done with it
async function choose(name) {
  fireEvent.contextMenu(row());
  await userEvent.click(screen.getByRole('menuitem', { name }));
}

// It is 2026: a day of this year has no year
beforeEach(() => void vi.useFakeTimers({ now: new Date('2026-10-26T05:00:00.000Z'), toFake: ['Date'] }));
afterEach(() => vi.useRealTimers());

describe('RuleRow', () => {
  it('shows what people call it, the signed amount, how often and when next', () => {
    renderRow(makeRule());

    expect(screen.getByText('Rent')).toBeInTheDocument();
    expect(row()).toHaveTextContent('−3,500,000 ₫');
    expect(row()).toHaveTextContent('Every month · next 30 Nov');
    expect(row()).not.toHaveAttribute('data-off');
  });

  it('shows an income rule with a plus', () => {
    renderRow(makeRule({ category: { _id: 'c2', name: 'Salary', color: '#3DB383', type: 'income' }, frequency: 'weekly' }));

    expect(row()).toHaveTextContent('+3,500,000 ₫');
    expect(row()).toHaveTextContent('Every week');
  });

  it.each([
    ['paused instead of a date when the rule is off', { active: false }, 'paused', false],
    ['ended when the rule has passed its end date', { ended: true }, 'ended', true],
  ])('says %s', (_name, overrides, word, checked) => {
    renderRow(makeRule(overrides));
    expect(row()).toHaveTextContent(`Every month · ${word}`);
    expect(row()).not.toHaveTextContent('30 Nov');
    expect(row()).toHaveAttribute('data-off');
    expect(within(row()).getByRole('switch', { checked })).toBeInTheDocument();
  });

  it('is named after the category when there is no note', () => {
    renderRow(makeRule({ note: '' }));

    expect(screen.getByRole('switch', { name: 'Write Bills by itself' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Bills' })).toBeInTheDocument();
  });

  it('calls its handlers', async () => {
    const rule = makeRule();
    const { onToggle, onEdit, onDelete } = renderRow(rule);

    await userEvent.click(screen.getByRole('switch', { name: 'Write Rent by itself' }));
    expect(onToggle).toHaveBeenCalledWith(rule);
    await userEvent.click(screen.getByRole('button', { name: 'Rent' }));
    await choose('Edit');
    expect(onEdit.mock.calls).toEqual([[rule], [rule]]);
    await choose('Delete');
    expect(onDelete).toHaveBeenCalledWith(rule);
  });

  // It stands in the list before the API has answered (savedIn in data/patch.ts)
  it('locks a rule that is still being saved, and leaves out the day only the API can work out', async () => {
    const { onToggle, onEdit, onDelete } = renderRow({ ...makeRule(), saving: true });
    expect(row()).toHaveAttribute('aria-busy', 'true');
    expect(row()).not.toHaveTextContent('30 Nov');

    expect(screen.getByRole('switch')).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(screen.getByRole('switch'));
    await userEvent.click(screen.getByRole('button', { name: 'Rent' }));
    fireEvent.contextMenu(row());
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
    for (const handler of [onToggle, onEdit, onDelete]) expect(handler).not.toHaveBeenCalled();
  });
});
