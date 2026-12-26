import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import i18n from '../../i18n/index.ts';
import KindLabel from './KindLabel.tsx';

const transaction = { _id: 't1', type: 'expense', amount: 100000, category: { _id: 'c1', name: 'Food', color: '#F07D62' } };

describe('KindLabel', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it.each(['borrow', 'repay', 'lend', 'collect'])('says Debt on a %s transaction', (debtKind) => {
    render(<KindLabel transaction={{ ...transaction, type: 'debt', debtKind }} />);
    expect(screen.getByText('Debt')).toBeInTheDocument();
  });

  it.each([
    { kind: 'an expense', fields: {} },
    { kind: 'an income', fields: { type: 'income' } },
    // The lists already show "Savings" as the category of this one
    { kind: 'a savings line', fields: { goal: { _id: 'g1', name: 'Macbook' } } },
  ])('shows nothing on $kind', ({ fields }) => {
    const { container } = render(<KindLabel transaction={{ ...transaction, ...fields }} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('is in the language of the app', async () => {
    await i18n.changeLanguage('vi');
    render(<KindLabel transaction={{ ...transaction, type: 'debt', debtKind: 'repay' }} />);
    expect(screen.getByText('Vay nợ')).toBeInTheDocument();
  });
});
