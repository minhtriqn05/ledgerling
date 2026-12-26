import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import WalletsTotal from './WalletsTotal.jsx';

const wallet = (name, balance) => ({ _id: name, name, balance, saved: 0, available: balance, archived: false, color: '#4A9FE3' });
const names = () => within(screen.getByRole('list')).getAllByRole('listitem').map((item) => item.textContent);

describe('WalletsTotal', () => {
  it('names up to four wallets with their share, the largest first', () => {
    render(<WalletsTotal wallets={[wallet('Cash', 100), wallet('Bank', 600), wallet('MoMo', 200), wallet('Card', 100)]} />);
    expect(names()).toEqual(['Bank60%', 'MoMo20%', 'Cash10%', 'Card10%']);
  });

  it('puts the small ones together when there are more', () => {
    const wallets = [500, 200, 100, 100, 60, 40].map((balance, index) => wallet(`W${index}`, balance));
    render(<WalletsTotal wallets={wallets} />);
    expect(names()).toEqual(['W050%', 'W120%', 'W210%', 'Other wallets20%']);
  });

  it('leaves out a wallet without money, and shows no split when none has any', () => {
    const { rerender } = render(<WalletsTotal wallets={[wallet('Cash', 300), wallet('Card', -50)]} />);
    expect(names()).toEqual(['Cash100%']);
    rerender(<WalletsTotal wallets={[wallet('Card', -50)]} />);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
