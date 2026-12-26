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
function open({ phone = false, empty = false } = {}) {
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    matches: phone && query.includes('767px'), media: query, addEventListener: () => {}, removeEventListener: () => {},
  }));
  render(
    <ToastProvider>
      <FileActions filters={FILTERS} empty={empty} onImport={onImport} />
    </ToastProvider>
  );
}
afterEach(() => vi.restoreAllMocks());

it('has a button with words for each on a wide screen', () => {
  open({ empty: true });
  fireEvent.click(screen.getByRole('button', { name: 'Import CSV' }));
  expect(onImport).toHaveBeenCalledOnce();
  expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
});

it('has one button on a phone, and its menu says what both do', async () => {
  const file = { blob: new Blob(['a']), filename: 'transactions.csv' };
  exportTransactions.mockResolvedValue(file);
  open({ phone: true });
  fireEvent.click(screen.getByRole('button', { name: 'Import and export' }));
  expect(await screen.findByRole('menuitem', { name: 'Import CSV' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Export CSV' }));
  await waitFor(() => expect(downloadFile).toHaveBeenCalledWith(file.blob, file.filename));
});
