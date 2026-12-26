import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '../../i18n/index.js';
import WalletCard from './WalletCard.jsx';

const bank = {
  _id: 'w1',
  name: 'Vietcombank',
  type: 'bank',
  color: '#4A9FE3',
  initialBalance: 1000000,
  income: 500000,
  expense: 100000,
  transfersIn: 50000,
  transfersOut: 300000,
  balance: 1150000,
  archived: false,
  isDefault: false,
};

function renderCard(wallet) {
  const handlers = { onEdit: vi.fn(), onArchive: vi.fn(), onRestore: vi.fn(), onDelete: vi.fn() };
  render(<WalletCard wallet={wallet} {...handlers} />);
  return handlers;
}

describe('WalletCard', () => {
  it('shows the name, the type, the balance and where the money came from', () => {
    renderCard(bank);
    const card = screen.getByTestId('wallet-card');

    expect(within(card).getByRole('heading', { name: 'Vietcombank' })).toBeInTheDocument();
    expect(within(card).getByText('Bank')).toBeInTheDocument();
    expect(within(card).getByTestId('wallet-balance')).toHaveTextContent('1,150,000');
    expect(within(card).getByText(/Started with 1,000,000/)).toBeInTheDocument();
    // Money in = income + transfers in; money out = expense + transfers out
    expect(within(card).getByText(/\+550,000/)).toBeInTheDocument();
    expect(within(card).getByText(/−400,000/)).toBeInTheDocument();
  });

  it('shows no plus or minus sign on nothing', () => {
    renderCard({ ...bank, income: 0, expense: 0, transfersIn: 0, transfersOut: 0, balance: 1000000 });
    expect(screen.queryByText(/\+0/)).not.toBeInTheDocument();
    expect(screen.queryByText(/−0/)).not.toBeInTheDocument();
  });

  it('a normal wallet can be edited, archived and deleted', async () => {
    const handlers = renderCard(bank);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Vietcombank' }));
    await userEvent.click(screen.getByRole('button', { name: 'Archive Vietcombank' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete Vietcombank' }));

    expect(handlers.onEdit).toHaveBeenCalledWith(bank);
    expect(handlers.onArchive).toHaveBeenCalledWith(bank);
    expect(handlers.onDelete).toHaveBeenCalledWith(bank);
  });

  it('the default wallet says so, and can only be edited', () => {
    renderCard({ ...bank, name: 'Cash', type: 'cash', isDefault: true });
    expect(screen.getByText('Default')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Cash' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archive Cash' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Cash' })).not.toBeInTheDocument();
  });

  it('an archived wallet can come back', async () => {
    const wallet = { ...bank, archived: true };
    const handlers = renderCard(wallet);
    expect(screen.queryByRole('button', { name: 'Archive Vietcombank' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Bring back Vietcombank' }));
    expect(handlers.onRestore).toHaveBeenCalledWith(wallet);
  });

  it('a balance below 0 shows its minus', () => {
    renderCard({ ...bank, balance: -2500 });
    expect(screen.getByTestId('wallet-balance')).toHaveTextContent('-2,500');
  });
});

describe('WalletCard: available, actual balance and set aside', () => {
  // 400,000 ₫ of the 1,150,000 ₫ in the bank is set aside for savings goals
  const withSavings = { ...bank, saved: 400000, available: 750000 };
  // The amount beside "In" or "Out"
  const flow = (label) => screen.getByText(label, { selector: 'em' }).nextElementSibling;

  afterEach(() => i18n.changeLanguage('en'));

  it('leads with the money that can be used, then says what is really there and what is set aside', () => {
    renderCard(withSavings);

    // The text in reading order: Available comes first, the two numbers it is worked out from come after it
    expect(screen.getByTestId('wallet-card')).toHaveTextContent(
      /Available ?750,000 ₫ ?Actual balance 1,150,000 ₫ ?Set aside 400,000 ₫/
    );
  });

  it('a wallet without savings has all of its money available', () => {
    renderCard({ ...bank, saved: 0, available: 1150000 });

    expect(screen.getByTestId('wallet-available')).toHaveTextContent(/^1,150,000 ₫$/);
    expect(screen.getByTestId('wallet-balance')).toHaveTextContent(/^1,150,000 ₫$/);
    expect(screen.getByTestId('wallet-saved')).toHaveTextContent(/^0 ₫$/);
  });

  it('counts the whole balance as available in an answer kept offline from before savings', () => {
    // bank has no `saved` and no `available`, like a wallet this device stored with an older version of the app
    renderCard(bank);

    expect(screen.getByTestId('wallet-available')).toHaveTextContent(/^1,150,000 ₫$/);
    expect(screen.getByTestId('wallet-saved')).toHaveTextContent(/^0 ₫$/);
  });

  it('shows a minus when more is set aside than the wallet still holds', () => {
    renderCard({ ...bank, balance: 300000, saved: 400000, available: -100000 });

    expect(screen.getByTestId('wallet-available')).toHaveTextContent(/^-100,000 ₫$/);
    expect(screen.getByTestId('wallet-balance')).toHaveTextContent(/^300,000 ₫$/);
  });

  it('counts the money of debts in what came in and what went out', () => {
    renderCard({ ...bank, debtIn: 2000000, debtOut: 700000, balance: 2450000 });

    // In: 550,000 and 2,000,000 borrowed or collected. Out: 400,000 and 700,000 lent or paid back.
    expect(flow('In')).toHaveTextContent('+2,550,000 ₫');
    expect(flow('Out')).toHaveTextContent('−1,100,000 ₫');
  });

  it('keeps the ₫ sign on the same line as the main number', () => {
    renderCard(withSavings);

    // The raw text: a non-breaking space between the two
    expect(screen.getByTestId('wallet-available').textContent).toBe(`750,000${String.fromCharCode(0xa0)}₫`);
  });

  it('writes the three numbers the Vietnamese way in Vietnamese, with đ right after the amount', async () => {
    await i18n.changeLanguage('vi');
    renderCard(withSavings);

    expect(screen.getByTestId('wallet-card')).toHaveTextContent(
      /Có thể sử dụng ?750\.000đ ?Số dư thực tế 1\.150\.000đ ?Đã để dành 400\.000đ/
    );
  });
});
