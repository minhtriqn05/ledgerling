import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TransactionList from './TransactionList.tsx';
import SelectionBar from './SelectionBar.tsx';

vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => ({ error: vi.fn() }) }));

const food = { _id: 'c1', name: 'Food', color: '#F07D62', icon: '🍜' };
const bills = { _id: 'c2', name: 'Bills', color: '#F19A52', icon: null };
const base = { type: 'expense', currency: 'VND', amount: 100000, date: '2026-10-01T05:00:00.000Z', tags: [] };
const rows = [
  { ...base, _id: 't1', category: food, note: 'Lunch' },
  { ...base, _id: 't2', category: bills, note: 'Rent' },
  { ...base, _id: 't3', category: food, note: '' },
];

function renderList(props = {}) {
  const handlers = { onOpen: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onTagClick: vi.fn(), onToggle: vi.fn() };
  render(<TransactionList transactions={rows} month="2026-10" selecting {...handlers} {...props} />);
  return handlers;
}

const box = (name) => screen.getByRole('checkbox', { name });

describe('TransactionList selection', () => {
  it('has no checkboxes until somebody starts to choose rows', () => {
    renderList({ selecting: false });
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });

  it('has a checkbox for every row, named after the note or the category', () => {
    renderList();
    expect(box('Select Lunch')).toBeInTheDocument();
    expect(box('Select Rent')).toBeInTheDocument();
    expect(box('Select Food')).toBeInTheDocument(); // t3 has no note
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  });

  it('ticks the rows that are in selectedIds', () => {
    renderList({ selectedIds: new Set(['t2']) });
    expect(box('Select Rent')).toBeChecked();
    expect(box('Select Lunch')).not.toBeChecked();
  });

  it('calls onToggle with the id of the row whose box or name was pressed, and opens nothing', async () => {
    const { onToggle, onOpen } = renderList();
    await userEvent.click(box('Select Rent'));
    expect(onToggle).toHaveBeenLastCalledWith('t2', false);
    await userEvent.click(screen.getByRole('button', { name: 'Open details of Lunch' }));
    expect(onToggle).toHaveBeenLastCalledWith('t1');
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('with Shift it asks for every row up to that one, on the box and on the row', async () => {
    const { onToggle } = renderList();
    const user = userEvent.setup();
    await user.keyboard('{Shift>}');
    await user.click(box('Select Rent'));
    expect(onToggle).toHaveBeenLastCalledWith('t2', true);
    await user.click(screen.getAllByText('Food')[0]);
    expect(onToggle).toHaveBeenLastCalledWith('t1', true);
  });

  it('the menu of a row begins to choose with that row', async () => {
    const { onToggle } = renderList({ selecting: false });
    await userEvent.click(screen.getByRole('button', { name: 'More actions for Rent' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Select' }));
    expect(onToggle).toHaveBeenCalledExactlyOnceWith('t2');
  });

  it('a row that is still being saved has no box', () => {
    renderList({ transactions: [{ ...rows[0], _id: 'new-1', saving: true }, rows[1]] });
    expect(screen.getAllByRole('checkbox')).toEqual([box('Select Rent')]);
  });

  it('shows a picture on every row, never the first letter, also for a category without an icon', () => {
    renderList();
    const marks = screen.getAllByTestId('category-mark');
    expect(marks).toHaveLength(rows.length);
    marks.forEach((mark) => expect(mark).toHaveAttribute('data-picture'));
    expect(screen.queryByText('B')).not.toBeInTheDocument(); // Bills has no icon
  });
});

describe('SelectionBar', () => {
  function renderBar(ids, shown = rows) {
    const handlers = { onChangeCategory: vi.fn(), onDelete: vi.fn() };
    const selection = { ids: new Set(ids), toggleAll: vi.fn(), clear: vi.fn() };
    render(<SelectionBar rows={shown} selection={selection} {...handlers} />);
    return { ...handlers, ...selection };
  }
  const button = (name) => screen.getByRole('button', { name });

  it('says how many rows are selected and how much they are', () => {
    renderBar(['t1', 't2']);
    expect(screen.getByRole('status')).toHaveTextContent('2 entries, 200,000 ₫');
  });

  it('counts a row in another currency, but not its amount', () => {
    renderBar(['t1', 'usd'], [...rows, { ...rows[0], _id: 'usd', currency: 'USD', amount: 10 }]);
    expect(screen.getByRole('status')).toHaveTextContent('2 entries, 100,000 ₫');
  });

  it('offers nothing to do before the first row is ticked', () => {
    renderBar([]);
    expect(screen.getByRole('status')).toHaveTextContent('Touch the entries one by one');
    expect(button('Change category')).toBeDisabled();
    expect(button('Delete')).toBeDisabled();
  });

  it('has the three actions', async () => {
    const { onChangeCategory, onDelete, clear } = renderBar(['t1']);
    await userEvent.click(button('Change category'));
    await userEvent.click(button('Delete'));
    await userEvent.click(button('Stop selecting'));

    expect(onChangeCategory).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['some rows are ticked: it ticks all of them', ['t1'], rows, true],
    ['every row is ticked: it clears them', ['t1', 't2', 't3'], rows, false],
    ['a row that is still being saved does not count', ['t1', 't2', 't3'], [{ ...rows[0], _id: 'new-1', saving: true }, ...rows], false],
  ])('"Select all" when %s', async (_when, ids, shown, asksFor) => {
    const { toggleAll } = renderBar(ids, shown);
    expect(button('Select all')).toHaveAttribute('aria-pressed', String(!asksFor));
    await userEvent.click(button('Select all'));
    expect(toggleAll).toHaveBeenCalledExactlyOnceWith(asksFor);
  });
});
