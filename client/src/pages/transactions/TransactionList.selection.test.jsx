import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TransactionList from './TransactionList.tsx';
import BulkBar from './BulkBar.tsx';

vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => ({ error: vi.fn() }) }));

const food = { _id: 'c1', name: 'Food', color: '#F07D62', icon: '🍜' };
const bills = { _id: 'c2', name: 'Bills', color: '#F19A52', icon: null };
const base = { type: 'expense', amount: 100000, date: '2026-10-01T05:00:00.000Z', tags: [] };
const rows = [
  { ...base, _id: 't1', category: food, note: 'Lunch' },
  { ...base, _id: 't2', category: bills, note: 'Rent' },
  { ...base, _id: 't3', category: food, note: '' },
];

function renderList(props = {}) {
  const handlers = { onEdit: vi.fn(), onDelete: vi.fn(), onTagClick: vi.fn(), onToggle: vi.fn(), onToggleAll: vi.fn() };
  render(<TransactionList transactions={rows} {...handlers} {...props} />);
  return handlers;
}

const box = (name) => screen.getByRole('checkbox', { name });

describe('TransactionList selection', () => {
  it('has no checkboxes when selection is not used', () => {
    render(<TransactionList transactions={rows} onEdit={vi.fn()} onDelete={vi.fn()} onTagClick={vi.fn()} />);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });

  it('has a checkbox for every row, named after the note or the category', () => {
    renderList();
    expect(box('Select Lunch')).toBeInTheDocument();
    expect(box('Select Rent')).toBeInTheDocument();
    expect(box('Select Food')).toBeInTheDocument(); // t3 has no note
    // One for each row and the one for all of them
    expect(screen.getAllByRole('checkbox')).toHaveLength(4);
  });

  it('ticks the rows that are in selectedIds', () => {
    renderList({ selectedIds: new Set(['t2']) });
    expect(box('Select Rent')).toBeChecked();
    expect(box('Select Lunch')).not.toBeChecked();
  });

  it('calls onToggle with the id of the row that was clicked', async () => {
    const { onToggle } = renderList();
    await userEvent.click(box('Select Rent'));
    expect(onToggle).toHaveBeenCalledWith('t2', false);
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

  it('a phone gets a button that brings the boxes', async () => {
    const onSelecting = vi.fn();
    renderList({ onSelecting });
    await userEvent.click(screen.getByRole('button', { name: 'Select' }));
    expect(onSelecting).toHaveBeenCalledWith(true);
  });

  it('the select-all box asks to select every row', async () => {
    const { onToggleAll } = renderList();
    await userEvent.click(box('Select all on this page'));
    expect(onToggleAll).toHaveBeenCalledWith(true);
  });

  it('the select-all box is checked when every row is selected, and asks to clear', async () => {
    const { onToggleAll } = renderList({ selectedIds: new Set(['t1', 't2', 't3']) });
    const all = box('Select all on this page');
    expect(all).toBeChecked();
    expect(all.indeterminate).toBe(false);

    await userEvent.click(all);
    expect(onToggleAll).toHaveBeenCalledWith(false);
  });

  it('the select-all box is checked without a row that is still being saved', () => {
    const added = { ...base, _id: 'new-1', category: food, note: 'Tea', saving: true };
    renderList({ transactions: [added, ...rows], selectedIds: new Set(['t1', 't2', 't3']) });
    expect(box('Select all on this page')).toBeChecked();
  });

  it('the select-all box shows a dash when only some rows are selected', () => {
    renderList({ selectedIds: new Set(['t1']) });
    const all = box('Select all on this page');
    expect(all).not.toBeChecked();
    expect(all.indeterminate).toBe(true);
  });

  it('shows an icon tile on every row, never the first letter, also for a category without an icon', () => {
    renderList();
    const marks = screen.getAllByTestId('category-mark');
    expect(marks).toHaveLength(rows.length);
    marks.forEach((mark) => expect(mark.querySelector('svg')).toBeInTheDocument());
    expect(screen.queryByText('B')).not.toBeInTheDocument(); // Bills has no icon
  });
});

describe('BulkBar', () => {
  function renderBar() {
    const handlers = { onChangeCategory: vi.fn(), onDelete: vi.fn(), onClear: vi.fn() };
    render(<BulkBar count={3} {...handlers} />);
    return handlers;
  }

  it('says how many rows are selected', () => {
    renderBar();
    expect(screen.getByText('3 selected')).toBeInTheDocument();
  });

  it('has the three actions', async () => {
    const { onChangeCategory, onDelete, onClear } = renderBar();

    await userEvent.click(screen.getByRole('button', { name: 'Change category' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
    await userEvent.click(screen.getByRole('button', { name: 'Clear selection' }));

    expect(onChangeCategory).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
