import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { exportTransactions } from '../../api/transactions.ts';
import { ToastProvider } from '../../context/ToastContext.tsx';
import { downloadFile } from '../../utils/downloadFile.ts';
import FileActions from './FileActions.tsx';

vi.mock('../../api/transactions.ts', () => ({ exportTransactions: vi.fn() }));
vi.mock('../../utils/downloadFile.ts', () => ({ downloadFile: vi.fn() }));

const FILTERS = { month: '2026-12', from: '', to: '', q: '', hasRange: false };
const onImport = vi.fn();
function open({ empty = false } = {}) {
  render(
    <ToastProvider>
      <FileActions filters={FILTERS} empty={empty} onImport={onImport} />
    </ToastProvider>
  );
}
afterEach(() => vi.clearAllMocks());

it('opens the import, and has nothing to save when no transaction fits', () => {
  open({ empty: true });
  fireEvent.click(screen.getByRole('button', { name: 'Import CSV' }));
  expect(onImport).toHaveBeenCalledOnce();
  expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
});

it('saves every transaction that fits the filters as a file', async () => {
  const file = { blob: new Blob(['a']), filename: 'transactions.csv' };
  exportTransactions.mockResolvedValue(file);
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
  await waitFor(() => expect(downloadFile).toHaveBeenCalledWith(file.blob, file.filename));
  expect(exportTransactions).toHaveBeenCalledWith(expect.objectContaining({ month: '2026-12' }));
});
