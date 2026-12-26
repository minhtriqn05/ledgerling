import { describe, expect, it } from 'vitest';
import { activeWallets, defaultWalletId, overAvailable, selectableWallets, walletIcon, walletTotals } from './wallets.ts';

const cash = { _id: 'cash', name: 'Cash', type: 'cash', isDefault: true, archived: false, balance: 300 };
const bank = { _id: 'bank', name: 'Bank', type: 'bank', isDefault: false, archived: false, balance: 700 };
const old = { _id: 'old', name: 'Old', type: 'ewallet', isDefault: false, archived: true, balance: 50 };

describe('walletTotals', () => {
  // As GET /api/wallets answers since money can be set aside: available = balance − saved
  const withSavings = (wallet, saved) => ({ ...wallet, saved, available: wallet.balance - saved });

  it('adds up the balance, the money set aside and the money that can be used', () => {
    expect(walletTotals([withSavings(cash, 100), withSavings(bank, 200)])).toEqual({ balance: 1000, saved: 300, available: 700 });
  });

  it('is 0 without wallets, and counts a wallet below 0', () => {
    expect(walletTotals([])).toEqual({ balance: 0, saved: 0, available: 0 });
    expect(walletTotals([{ ...cash, balance: -100 }, bank])).toEqual({ balance: 600, saved: 0, available: 600 });
  });

  it('counts an archived wallet too, because its money is still there', () => {
    expect(walletTotals([withSavings(cash, 100), withSavings(old, 20)])).toEqual({ balance: 350, saved: 120, available: 230 });
  });

  it('takes the whole balance of a wallet from an older answer as available', () => {
    expect(walletTotals([cash, bank])).toEqual({ balance: 1000, saved: 0, available: 1000 });
    expect(walletTotals([cash, withSavings(bank, 200)])).toEqual({ balance: 1000, saved: 200, available: 800 });
  });

  it('has nothing available when all of the money is set aside, and less than nothing when some of it was spent', () => {
    expect(walletTotals([withSavings(bank, 700)])).toEqual({ balance: 700, saved: 700, available: 0 });
    expect(walletTotals([withSavings(bank, 900)])).toEqual({ balance: 700, saved: 900, available: -200 });
  });

  it('is 0 three times without wallets', () => {
    expect(walletTotals([])).toEqual({ balance: 0, saved: 0, available: 0 });
  });
});

describe('overAvailable', () => {
  // 1000 in the wallet, 700 of it set aside
  const wallet = { ...bank, balance: 1000, saved: 700, available: 300 };

  it('is nothing while the money is there, up to the last đồng', () => {
    expect(overAvailable(wallet, 0)).toBeNull();
    expect(overAvailable(wallet, 299)).toBeNull();
    expect(overAvailable(wallet, 300)).toBeNull();
  });

  it('says how much is not available, and whether the money set aside is still enough', () => {
    expect(overAvailable(wallet, 301)).toEqual({ over: 1, available: 300, belowZero: false });
    expect(overAvailable(wallet, 1000)).toEqual({ over: 700, available: 300, belowZero: false });
    expect(overAvailable(wallet, 1001)).toEqual({ over: 701, available: 300, belowZero: true });
  });

  it('counts from below zero when more than what was available was spent before', () => {
    expect(overAvailable({ ...wallet, balance: 500, available: -200 }, 100)).toEqual({ over: 300, available: -200, belowZero: false });
  });

  it('takes the whole balance as available for a wallet from an older answer', () => {
    expect(overAvailable(cash, 300)).toBeNull();
    expect(overAvailable(cash, 301)).toEqual({ over: 1, available: 300, belowZero: true });
  });

  it('is nothing without a wallet, or without its numbers', () => {
    expect(overAvailable(undefined, 500)).toBeNull();
    expect(overAvailable({ _id: 'cash', name: 'Cash' }, 500)).toBeNull();
  });

  describe('for an edit', () => {
    // The wallet after an expense of 400: the numbers include it
    const after = { ...wallet, balance: 600, available: -100 };

    it('does not warn again when the edit takes no more than before', () => {
      expect(overAvailable(after, 400, 400)).toBeNull();
      expect(overAvailable(after, 350, 400)).toBeNull();
    });

    it('counts from what was available before the transaction', () => {
      expect(overAvailable(after, 500, 400)).toEqual({ over: 200, available: 300, belowZero: false });
      expect(overAvailable({ ...wallet, balance: 900, available: 200 }, 250, 100)).toBeNull();
    });

    it('takes the money of an income out again when it becomes an expense', () => {
      // An income of 200 is in the 300 that are available
      expect(overAvailable(wallet, 100, -200)).toBeNull();
      expect(overAvailable(wallet, 150, -200)).toEqual({ over: 50, available: 100, belowZero: false });
    });
  });
});

describe('activeWallets', () => {
  it('leaves out the archived ones', () => {
    expect(activeWallets([cash, bank, old]).map((w) => w._id)).toEqual(['cash', 'bank']);
  });
});

describe('defaultWalletId', () => {
  it('is the default wallet, wherever it is in the list', () => {
    expect(defaultWalletId([bank, old, cash])).toBe('cash');
  });

  it('falls back to the first active wallet, and is undefined when there is none', () => {
    expect(defaultWalletId([old, bank])).toBe('bank');
    expect(defaultWalletId([old])).toBeUndefined();
    expect(defaultWalletId([])).toBeUndefined();
  });
});

describe('selectableWallets', () => {
  it('has the active wallets', () => {
    expect(selectableWallets([cash, bank, old]).map((w) => w._id)).toEqual(['cash', 'bank']);
  });

  it('keeps the archived wallet the transaction is already in', () => {
    expect(selectableWallets([cash, bank, old], 'old').map((w) => w._id)).toEqual(['cash', 'bank', 'old']);
  });
});

describe('walletIcon', () => {
  it('has an icon for every type and a general one for anything else', () => {
    expect(walletIcon('cash')).toBe('banknote');
    expect(walletIcon('bank')).toBe('bank');
    expect(walletIcon('ewallet')).toBe('smartphone');
    expect(walletIcon('gold')).toBe('wallet');
  });
});
