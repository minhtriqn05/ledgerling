import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import OverAvailableNote from './OverAvailableNote.tsx';

const CASH = { _id: 'w1', name: 'Cash', balance: 0, available: 0, initialBalance: 0, income: 0, debtIn: 0, transfersIn: 0 };

it('does not warn a new person who has not said yet what is in the wallet, but says where to do it', () => {
  render(<OverAvailableNote wallet={CASH} amount={45000} />);
  expect(screen.getByRole('status')).toHaveTextContent(/^Cash has no money entered yet, so its balance will be .45,000.₫\. You can enter/);
});

it('warns when a wallet that had money does not have enough', () => {
  render(<OverAvailableNote wallet={{ ...CASH, income: 20000, balance: 20000, available: 20000 }} amount={45000} />);
  expect(screen.getByRole('status')).toHaveTextContent('so its balance drops below zero');
});
