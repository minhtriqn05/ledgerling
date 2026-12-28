import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import DeleteAccountDialog from './DeleteAccountDialog.tsx';
import { deleteAccount } from '../../api/users.ts';

vi.mock('../../api/users.ts', () => ({ deleteAccount: vi.fn() }));
const outbox = vi.hoisted(() => ({ emptyOutbox: vi.fn() }));
vi.mock('../../outbox/outbox.ts', () => outbox);
vi.mock('../../api/client.ts', async (importOriginal) => ({
  ...(await importOriginal()),
  getErrorMessage: (error) => error.response?.data?.message ?? 'Cannot reach the server.',
}));
const logout = vi.fn();
vi.mock('../../context/AuthContext.tsx', () => ({ useAuth: () => ({ logout }) }));
// The real toasts need the popover API of a browser, which jsdom does not have
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

function renderDialog() {
  return render(
    <MemoryRouter initialEntries={['/settings']}>
      <Routes>
        <Route path="/settings" element={<DeleteAccountDialog onClose={() => {}} />} />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

const deleteButton = () => screen.getByRole('button', { name: 'Delete my account' });

beforeEach(() => {
  deleteAccount.mockReset();
  logout.mockReset();
  outbox.emptyOutbox.mockReset();
  toast.success.mockReset();
});

describe('DeleteAccountDialog', () => {
  it('keeps the button off until DELETE is typed and a password is entered', async () => {
    const user = userEvent.setup();
    renderDialog();
    expect(deleteButton()).toBeDisabled();

    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    expect(deleteButton()).toBeDisabled(); // no password yet

    await user.type(screen.getByLabelText('Your password'), 'secret123');
    expect(deleteButton()).toBeEnabled();
  });

  it('tells the browser and password managers to leave both fields alone', () => {
    renderDialog();
    const word = screen.getByLabelText('Type DELETE to confirm');
    const password = screen.getByLabelText('Your password');

    expect(document.querySelector('form')).toHaveAttribute('autocomplete', 'off');
    expect(word).toHaveAttribute('autocomplete', 'off');
    expect(word).toHaveAttribute('name', 'delete-confirmation');
    expect(password).toHaveAttribute('autocomplete', 'new-password');
    expect(password).toHaveAttribute('name', 'delete-account-password');
    for (const field of [word, password]) {
      expect(field).toHaveValue('');
      expect(field).toHaveAttribute('data-1p-ignore');
      expect(field).toHaveAttribute('data-lpignore', 'true');
    }
  });

  it('wants the word in capitals, exactly', async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.type(screen.getByLabelText('Your password'), 'secret123');

    for (const wrong of ['delete', 'Delete', 'DELET', 'DELETE ', ' DELETE']) {
      const field = screen.getByLabelText('Type DELETE to confirm');
      await user.clear(field);
      await user.type(field, wrong);
      expect(deleteButton(), wrong).toBeDisabled();
    }
    await user.clear(screen.getByLabelText('Type DELETE to confirm'));
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    expect(deleteButton()).toBeEnabled();
  });

  it('deletes with the password, logs out and goes to the login page', async () => {
    const user = userEvent.setup();
    deleteAccount.mockResolvedValue();
    renderDialog();

    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    await user.type(screen.getByLabelText('Your password'), 'secret123');
    await user.click(deleteButton());

    expect(deleteAccount).toHaveBeenCalledWith('secret123');
    expect(await screen.findByText('Login page')).toBeInTheDocument();
    // What waited to be sent goes with the account
    expect(outbox.emptyOutbox).toHaveBeenCalledOnce();
    expect(logout).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith('Your account was deleted.');
  });

  it('shows the error and stays signed in when the password is wrong', async () => {
    const user = userEvent.setup();
    deleteAccount.mockRejectedValue({ response: { data: { message: 'The password is incorrect' } } });
    renderDialog();

    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    await user.type(screen.getByLabelText('Your password'), 'nope');
    await user.click(deleteButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('The password is incorrect');
    expect(logout).not.toHaveBeenCalled();
    expect(screen.queryByText('Login page')).not.toBeInTheDocument();
    // The button works again for another try
    await waitFor(() => expect(deleteButton()).toBeEnabled());
  });
});
