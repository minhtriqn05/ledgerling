import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ForgotPasswordPage from '../ForgotPasswordPage.tsx';
import RegisterPage from '../RegisterPage.tsx';
import ResetPasswordPage from '../ResetPasswordPage.tsx';

vi.mock('../../api/client.ts', () => ({
  getErrorMessage: (error) => error.response?.data?.message ?? 'Cannot reach the server.',
  bodyOf: (error) => error.response?.data,
}));
const auth = vi.hoisted(() => ({ register: vi.fn(), resetWithCode: vi.fn(), resetWithLink: vi.fn(), loginAsDemo: vi.fn() }));
vi.mock('../../context/AuthContext.tsx', () => ({ useAuth: () => auth }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => ({ error: vi.fn() }) }));
vi.mock('../../components/AuthLayout/authOutlet.ts', () => ({ useSceneWaiting: () => ({ waking: false }) }));

const CODE = 'K7QX-9M2T-RD4H-W8PC';
const enter = vi.fn();
const draw = (page) => render(<MemoryRouter>{page}</MemoryRouter>);
const refusal = (code, message) => ({ response: { data: { code, message } } });

async function expectTheCode(user) {
  expect(await screen.findByRole('heading', { name: 'Keep this code safe' })).toBeInTheDocument();
  expect(screen.getByText(CODE)).toBeInTheDocument();
  expect(enter).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'I have kept the code' }));
  expect(enter).toHaveBeenCalled();
}

beforeEach(() => {
  vi.resetAllMocks();
  for (const way of ['register', 'resetWithCode', 'resetWithLink']) auth[way].mockResolvedValue({ recoveryCode: CODE, email: 'ann@example.com', enter });
});

describe('a new account', () => {
  it('shows its recovery code before the app opens', async () => {
    const user = userEvent.setup();
    draw(<RegisterPage />);
    await user.type(screen.getByLabelText('Name'), 'Ann');
    await user.type(screen.getByLabelText('Email'), 'ann@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await expectTheCode(user);
  });
});

describe('a forgotten password', () => {
  async function fill(user) {
    await user.type(screen.getByLabelText('Email'), ' ann@example.com ');
    await user.type(screen.getByLabelText('Recovery code'), 'k7qx9m2trd4hw8pc');
    await user.type(screen.getByLabelText('New password'), 'secret456');
    await user.click(screen.getByRole('button', { name: 'Reset and log in' }));
  }

  it('is changed with the code, and a new code takes the place of the old one', async () => {
    const user = userEvent.setup();
    draw(<ForgotPasswordPage />);
    await fill(user);
    expect(auth.resetWithCode).toHaveBeenCalledWith('ann@example.com', 'k7qx9m2trd4hw8pc', 'secret456');
    await expectTheCode(user);
  });

  it('stays when the server refuses the code, which is said below it', async () => {
    const user = userEvent.setup();
    auth.resetWithCode.mockRejectedValue(refusal('RECOVERY_FAILED', 'The email or the recovery code is wrong.'));
    draw(<ForgotPasswordPage />);
    await fill(user);
    expect(await screen.findByText('The email or the recovery code is wrong.')).toBeInTheDocument();
    expect(screen.getByLabelText('Recovery code')).toHaveAttribute('aria-invalid', 'true');
  });

  it('needs all three fields before anything is sent', async () => {
    const user = userEvent.setup();
    draw(<ForgotPasswordPage />);
    await user.click(screen.getByRole('button', { name: 'Reset and log in' }));
    for (const problem of ['Please enter a valid email address.', 'Please enter your recovery code.', 'Password must be at least 8 characters.']) {
      expect(screen.getByText(problem)).toBeInTheDocument();
    }
    expect(auth.resetWithCode).not.toHaveBeenCalled();
  });
});

describe('the link of an admin', () => {
  it('takes its token out of the address and changes the password with it', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/reset-password#tok_1');
    draw(<ResetPasswordPage />);
    expect(window.location.href).not.toContain('tok_1');
    await user.type(screen.getByLabelText('New password'), 'secret456');
    await user.click(screen.getByRole('button', { name: 'Reset and log in' }));
    expect(auth.resetWithLink).toHaveBeenCalledWith('tok_1', 'secret456');
    await expectTheCode(user);
  });
});
