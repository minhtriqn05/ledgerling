import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeRecoveryCode } from '../../api/users.ts';
import RecoveryCodeDialog from './RecoveryCodeDialog.tsx';

vi.mock('../../api/users.ts', () => ({ makeRecoveryCode: vi.fn() }));
const auth = vi.hoisted(() => ({ user: { _id: 'u1', email: 'ann@example.com', hasRecoveryCode: false }, updateUser: vi.fn() }));
vi.mock('../../context/AuthContext.tsx', () => ({ useAuth: () => auth }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => ({ error: vi.fn() }) }));

const onClose = vi.fn();
const CODE = 'K7QX-9M2T-RD4H-W8PC';

beforeEach(() => {
  vi.clearAllMocks();
  auth.user.hasRecoveryCode = false;
});

describe('RecoveryCodeDialog', () => {
  it('asks for the password, then shows the code with the ways to keep it', async () => {
    const user = userEvent.setup();
    makeRecoveryCode.mockResolvedValue({ recoveryCode: CODE });
    render(<RecoveryCodeDialog onClose={onClose} />);
    await user.type(screen.getByLabelText('Your password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Make a new code' }));

    expect(await screen.findByText(CODE)).toBeInTheDocument();
    expect(makeRecoveryCode).toHaveBeenCalledWith('secret123');
    expect(auth.updateUser).toHaveBeenCalledWith({ ...auth.user, hasRecoveryCode: true });

    await user.click(screen.getByRole('button', { name: 'Copy the code' }));
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(CODE);

    await user.click(screen.getByRole('button', { name: 'I have kept the code' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('says that the old code ends, when there is one', () => {
    auth.user.hasRecoveryCode = true;
    render(<RecoveryCodeDialog onClose={onClose} />);
    expect(screen.getByText('A new code puts an end to the old one. Type your password to make it.')).toBeInTheDocument();
  });
});
