import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ImportDialog from './ImportDialog.tsx';
import { importTransactions } from '../../api/transactions.ts';
import { answered } from '../../test/answers.js';

vi.mock('../../api/transactions.ts', () => ({ importTransactions: vi.fn() }));

const categories = [
  { _id: 'c1', name: 'Food', type: 'expense' },
  { _id: 'c2', name: 'Salary', type: 'income' },
];

const HEADER = 'Date,Type,Category,Amount,Currency,Note,Tags';
const GOOD = '2026-10-27 12:30,expense,Food,45000,VND,Lunch,work;trip';
const BAD_CATEGORY = '2026-10-28 09:00,expense,Groceries,10000,VND,,';
const GOOD_INCOME = '2026-10-29 09:00,income,Salary,9000000,VND,Pay,';

function csvFile(...lines) {
  return new File([lines.join('\r\n')], 'ledgerling-2026-10.csv', { type: 'text/csv' });
}

function renderDialog(props = {}) {
  const onClose = vi.fn();
  render(<ImportDialog categories={answered(categories)} onClose={onClose} {...props} />);
  return { onClose };
}

// The place to choose a file, or the one to choose another
const fileInput = () => screen.getByLabelText(/^Choose (a CSV|another) file/);
const preview = () => screen.findByRole('list', { name: 'Preview of the file' });

beforeEach(() => {
  importTransactions.mockReset();
});

describe('ImportDialog', () => {
  it('starts without a preview and without anything to import', () => {
    renderDialog();

    expect(fileInput()).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Import/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Preview of the file' })).not.toBeInTheDocument();
  });

  it('previews the rows and marks the ones that cannot be imported', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.upload(fileInput(), csvFile(HEADER, GOOD, BAD_CATEGORY, GOOD_INCOME));

    expect(await screen.findByText(/3 rows found\./)).toHaveTextContent('1 row with a problem will be skipped.');
    const [lunch, groceries, pay, ...others] = within(await preview()).getAllByRole('listitem');
    expect(others).toHaveLength(0);
    expect(lunch).toHaveTextContent(/^Lunch.*#work · #trip/);
    expect(groceries).toHaveTextContent('Row 2: Category "Groceries" (expense) not found');
    [lunch, pay].forEach((row) => expect(row).not.toHaveTextContent('Row'));
    expect(screen.getByRole('button', { name: 'Import 2 entries' })).toBeEnabled();
  });

  it('shows the amounts as they were understood, and the currency when it is not VND', async () => {
    renderDialog();
    const lines = ['2026-10-27,expense,Food,35.000,,Lunch,', '2026-10-28,expense,Food,10,usd,Airport coffee,'];
    await userEvent.upload(fileInput(), csvFile(HEADER, ...lines));

    const [lunch, coffee] = within(await preview()).getAllByRole('listitem');
    expect(within(lunch).getByText('−35,000 ₫')).toBeInTheDocument();
    expect(within(coffee).getByText('10 USD')).toBeInTheDocument();
  });

  it('sends every row, then shows how many were imported and why the others were not', async () => {
    const user = userEvent.setup();
    renderDialog();
    const answer = { imported: 2, failed: 1, errors: [{ row: 2, message: 'Category "Groceries" (expense) not found' }] };
    importTransactions.mockResolvedValue(answer);

    await user.upload(fileInput(), csvFile(HEADER, GOOD, BAD_CATEGORY, GOOD_INCOME));
    await user.click(await screen.findByRole('button', { name: 'Import 2 entries' }));

    expect(importTransactions).toHaveBeenCalledTimes(1);
    const sent = importTransactions.mock.calls[0][0];
    expect(sent).toHaveLength(3);
    expect(sent[0]).toEqual({
      date: '2026-10-27 12:30',
      type: 'expense',
      category: 'Food',
      amount: 45000,
      currency: 'VND',
      note: 'Lunch',
      tags: ['work', 'trip'],
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Imported 2 transactions. 1 row could not be imported.');
    expect(screen.getByRole('list', { name: 'Rows that were not imported' })).toHaveTextContent(
      'Row 2: Category "Groceries" (expense) not found'
    );
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
  });

  it('reads a file dropped on the drop zone and shows its name', async () => {
    renderDialog();
    const zone = screen.getByText('Choose a CSV file');

    fireEvent.dragOver(zone, { dataTransfer: { files: [] } });
    expect(screen.getByText('Drop to add the file')).toBeInTheDocument();
    fireEvent.drop(zone, { dataTransfer: { files: [csvFile(HEADER, GOOD)] } });

    expect(await screen.findByText(/1 row found\./)).toBeInTheDocument();
    expect(screen.getByText('ledgerling-2026-10.csv')).toBeInTheDocument();
    expect(screen.getByText('Choose another file')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import 1 entry' })).toBeEnabled();
  });

  it('takes a file dropped beside the zone, and keeps it when a piece of text is dropped later', async () => {
    renderDialog();
    const beside = document.getElementById('file-hint');

    fireEvent.drop(beside, { dataTransfer: { files: [csvFile(HEADER, GOOD)] } });
    expect(await screen.findByText(/1 row found\./)).toBeInTheDocument();
    fireEvent.drop(beside, { dataTransfer: { files: [] } });
    expect(screen.getByText(/1 row found\./)).toBeInTheDocument();
  });

  it('shows the last chosen file, also when an earlier one takes longer to read', async () => {
    const user = userEvent.setup();
    renderDialog();
    const slow = csvFile(HEADER, GOOD, GOOD_INCOME);
    let finishSlow;
    slow.text = () => new Promise((resolve) => (finishSlow = () => resolve([HEADER, GOOD, GOOD_INCOME].join('\r\n'))));

    await user.upload(fileInput(), slow);
    await user.upload(fileInput(), csvFile(HEADER, GOOD));
    expect(await screen.findByText(/1 row found\./)).toBeInTheDocument();
    await act(async () => finishSlow());
    expect(screen.getByText(/1 row found\./)).toBeInTheDocument();
  });

  it('refuses a file without the needed columns', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.upload(fileInput(), csvFile('Date,Note', '2026-10-27,Lunch'));

    expect(await screen.findByText(/has no Type, Category, Amount column/)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Preview of the file' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Import/ })).not.toBeInTheDocument();
  });

  it('keeps Import disabled when no row is usable', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.upload(fileInput(), csvFile(HEADER, BAD_CATEGORY));

    expect(await screen.findByText(/1 row found\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import 0 entries' })).toBeDisabled();
  });

  it('shows the error of the API and lets the user try again', async () => {
    const user = userEvent.setup();
    renderDialog();
    importTransactions.mockRejectedValue({ response: { data: { message: 'You can import at most 500 rows at a time' } } });

    await user.upload(fileInput(), csvFile(HEADER, GOOD));
    await user.click(await screen.findByRole('button', { name: 'Import 1 entry' }));

    expect(await screen.findByText('You can import at most 500 rows at a time')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import 1 entry' })).toBeEnabled();
  });
});
