import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../../i18n/index.ts';
import WalletCard from './WalletCard.tsx';
import WalletTools from './WalletTools.tsx';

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

// tools: the card of the Wallets page, where something can be done with it
function renderCard(wallet, tools = false) {
  const handlers = { onEdit: vi.fn(), onArchive: vi.fn(), onRestore: vi.fn(), onDelete: vi.fn() };
  render(
    <MemoryRouter>
      <WalletCard wallet={wallet}>{tools && <WalletTools wallet={wallet} {...handlers} />}</WalletCard>
    </MemoryRouter>
  );
  return handlers;
}
const items = () => screen.getAllByRole('menuitem').map((item) => item.textContent);
const openMenu = () => fireEvent.contextMenu(screen.getByTestId('wallet-card'));

describe('WalletCard', () => {
  it('has the name of the wallet, which leads to its transactions', () => {
    renderCard(bank);
    expect(screen.getByRole('heading', { name: 'Vietcombank' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vietcombank' })).toHaveAttribute('href', '/transactions?wallet=w1');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('a normal wallet can be edited, archived and deleted, with its button or a right click', async () => {
    const handlers = renderCard(bank, true);
    await userEvent.click(screen.getByRole('button', { name: /Vietcombank/ }));
    expect(items()).toEqual(['Edit', 'Archive wallet', 'Delete']);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    expect(handlers.onEdit).toHaveBeenCalledOnce();
    openMenu();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Archive wallet' }));
    expect(handlers.onArchive).toHaveBeenCalledOnce();
    openMenu();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(handlers.onDelete).toHaveBeenCalledOnce();
  });

  it('the default wallet can only be edited', () => {
    renderCard({ ...bank, name: 'Cash', type: 'cash', isDefault: true }, true);
    openMenu();
    expect(items()).toEqual(['Edit']);
  });

  it('an archived wallet can come back', async () => {
    const handlers = renderCard({ ...bank, archived: true }, true);
    openMenu();
    expect(items()).toEqual(['Edit', 'Bring back wallet', 'Delete']);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Bring back wallet' }));
    expect(handlers.onRestore).toHaveBeenCalledOnce();
  });
});

describe('WalletCard: available, actual balance and set aside', () => {
  // 400,000 ₫ of the 1,150,000 ₫ in the bank is set aside for savings goals
  const withSavings = { ...bank, saved: 400000, available: 750000 };
  afterEach(() => i18n.changeLanguage('en'));

  it('leads with the money that can be used, then says what is really there and what is set aside', () => {
    renderCard(withSavings);

    // The text in reading order: Available comes first, the two numbers it belongs to come after it
    expect(screen.getByTestId('wallet-card')).toHaveTextContent(
      /Available ?750,000 ₫ ?Set aside ?400,000 ₫ ?Actual balance ?1,150,000 ₫/
    );
  });

  it('a wallet without savings has all of its money available', () => {
    renderCard({ ...bank, saved: 0, available: 1150000 });

    expect(screen.getByTestId('wallet-available')).toHaveTextContent(/^1,150,000 ₫$/);
    expect(screen.getByTestId('wallet-balance')).toHaveTextContent(/^1,150,000 ₫$/);
    expect(screen.getByTestId('wallet-saved')).toHaveTextContent(/^0 ₫$/);
  });

  it('counts the whole balance as available when the API is still older than the app', () => {
    // bank has no `saved` and no `available`
    renderCard(bank);

    expect(screen.getByTestId('wallet-available')).toHaveTextContent(/^1,150,000 ₫$/);
    expect(screen.getByTestId('wallet-saved')).toHaveTextContent(/^0 ₫$/);
  });

  it('a balance below 0 shows its minus', () => {
    renderCard({ ...bank, balance: -2500 });
    expect(screen.getByTestId('wallet-balance')).toHaveTextContent('−2,500');
  });

  it('shows a minus when more is set aside than the wallet still holds', () => {
    renderCard({ ...bank, balance: 300000, saved: 400000, available: -100000 });

    expect(screen.getByTestId('wallet-available')).toHaveTextContent(/^−100,000 ₫$/);
    expect(screen.getByTestId('wallet-balance')).toHaveTextContent(/^300,000 ₫$/);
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
      /Có thể sử dụng ?750\.000đ ?Đã để dành ?400\.000đ ?Số dư thực tế ?1\.150\.000đ/
    );
  });
});
