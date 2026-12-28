import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { exportMyData } from '../../api/users.ts';
import { downloadFile } from '../../utils/downloadFile.ts';
import AccountReminder from './AccountReminder.tsx';

vi.mock('../../api/users.ts', () => ({ exportMyData: vi.fn(), importMyData: vi.fn(), makeRecoveryCode: vi.fn() }));
vi.mock('../../utils/downloadFile.ts', () => ({ downloadFile: vi.fn() }));
const auth = vi.hoisted(() => ({ user: null, updateUser: vi.fn() }));
vi.mock('../../context/AuthContext.tsx', () => ({ useAuth: () => auth }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const draw = (changes) => {
  auth.user = { _id: 'u1', email: 'ann@example.com', isDemo: false, hasRecoveryCode: true, createdAt: '2020-01-01T00:00:00.000Z', ...changes };
  return render(<AccountReminder user={auth.user} />);
};
const line = () => screen.queryByRole('complementary', { name: 'About your account' });

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe('AccountReminder', () => {
  it('leads to the recovery code right here', async () => {
    draw({ hasRecoveryCode: false });
    expect(line()).toHaveTextContent('You have no recovery code yet.');
    await userEvent.click(screen.getByRole('button', { name: 'Make a code' }));
    expect(await screen.findByRole('dialog', { name: 'Recovery code' })).toBeInTheDocument();
  });

  it('stays away after it was closed', async () => {
    const { unmount } = draw({ hasRecoveryCode: false });
    await userEvent.click(screen.getByRole('button', { name: 'Later' }));
    expect(line()).toBeNull();
    unmount();
    draw({ hasRecoveryCode: false, lastBackupAt: new Date().toISOString() });
    expect(line()).toBeNull();
  });

  it('downloads the backup, and the account knows about it', async () => {
    exportMyData.mockResolvedValue({ exportedAt: '2026-12-27T01:00:00.000Z' });
    draw();
    await userEvent.click(screen.getByRole('button', { name: 'Download a copy' }));
    await waitFor(() => expect(auth.updateUser).toHaveBeenCalledWith({ ...auth.user, lastBackupAt: '2026-12-27T01:00:00.000Z' }));
    expect(downloadFile).toHaveBeenCalledWith(expect.any(Blob), 'ledgerling-data-2026-12-27.json');
  });
});
