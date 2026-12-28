import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { importMyData } from '../../api/users.ts';
import RestoreDialog from './RestoreDialog.tsx';

vi.mock('../../api/users.ts', () => ({ importMyData: vi.fn(), exportMyData: vi.fn() }));
vi.mock('../../api/client.ts', async (importOriginal) => ({
  ...(await importOriginal()),
  getErrorMessage: (error) => error.response?.data?.message ?? 'Cannot reach the server.',
}));

const NONE = { transactions: 0, wallets: 0, categories: 0, budgets: 0, debts: 0, goals: 0, recurringRules: 0, templates: 0, transfers: 0 };
const IN_FILE = { ...NONE, transactions: 1200, wallets: 2 };
const BACKUP = { version: 2, transactions: [] };
const file = (text, name = 'book.json') => new File([text], name, { type: 'application/json' });
const answer = (added) => ({ exportedAt: '2026-10-20T03:00:00.000Z', inFile: IN_FILE, added: { ...NONE, ...added } });

const onRestored = vi.fn();
const choose = (user, chosen) => user.upload(document.querySelector('input[type="file"]'), chosen);

beforeEach(() => {
  vi.clearAllMocks();
  importMyData.mockResolvedValue(answer({ transactions: 30 }));
});

describe('RestoreDialog', () => {
  it('shows what the file would add before anything is saved, then adds it', async () => {
    const user = userEvent.setup();
    render(<RestoreDialog onRestored={onRestored} onClose={() => {}} />);
    await choose(user, file(JSON.stringify(BACKUP)));

    expect(await screen.findByText('Backup of 20 Oct 2026')).toBeInTheDocument();
    expect(screen.getByText('30 new of 1,200')).toBeInTheDocument();
    expect(screen.getByText('0 new of 2')).toBeInTheDocument();
    expect(screen.queryByText('Budgets')).not.toBeInTheDocument(); // the file has none
    expect(importMyData.mock.calls).toEqual([[{ backup: BACKUP, mode: 'merge', preview: true }]]);

    await user.click(screen.getByRole('button', { name: 'Merge into the book' }));
    await waitFor(() => expect(onRestored).toHaveBeenCalledWith('The backup was restored'));
    expect(importMyData).toHaveBeenLastCalledWith({ backup: BACKUP, mode: 'merge', preview: false });
  });

  it('says what replacing means before it is done', async () => {
    const user = userEvent.setup();
    render(<RestoreDialog onRestored={onRestored} onClose={() => {}} />);
    await choose(user, file(JSON.stringify(BACKUP)));
    await user.click(await screen.findByRole('button', { name: 'Replace all' }));

    expect(await screen.findByText(/Everything in the book is deleted/)).toBeInTheDocument();
    expect(importMyData).toHaveBeenLastCalledWith({ backup: BACKUP, mode: 'replace', preview: true });
    await user.click(screen.getByRole('button', { name: 'Delete the book and replace it' }));
    await waitFor(() => expect(importMyData).toHaveBeenLastCalledWith({ backup: BACKUP, mode: 'replace', preview: false }));
  });

  it('has nothing to add when the book has it all', async () => {
    const user = userEvent.setup();
    importMyData.mockResolvedValue(answer({}));
    render(<RestoreDialog onRestored={onRestored} onClose={() => {}} />);
    await choose(user, file(JSON.stringify(BACKUP)));
    expect(await screen.findByText('The book already has everything in this backup.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Merge into the book' })).toBeDisabled();
  });

  it('says what is wrong with another file, and lets another one be dropped', async () => {
    importMyData.mockRejectedValueOnce({ response: { data: { message: 'This file is not a backup of Ledgerling, or it is damaged.' } } });
    render(<RestoreDialog onRestored={onRestored} onClose={() => {}} />);
    const beside = document.getElementById('file-hint');
    fireEvent.drop(beside, { dataTransfer: { files: [file('no json', 'holiday.json')] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('not a backup of Ledgerling');
    expect(importMyData).toHaveBeenCalledWith({ backup: null, mode: 'merge', preview: true });

    fireEvent.drop(beside, { dataTransfer: { files: [file(JSON.stringify(BACKUP))] } });
    expect(await screen.findByText('Backup of 20 Oct 2026')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
