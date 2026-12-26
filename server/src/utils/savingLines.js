// The wallet of a contribution, as a string. One made before savings came from wallets has none: its money is in the
// default wallet.
export const walletOf = (contribution, defaultWalletId) => String(contribution.walletId ?? defaultWalletId);

// How much each contribution of a savings goal counts in the expenses: the amount of its savings line.
// A contribution counts with its whole amount, but for one case. The money of a contribution without a walletId was set
// aside before savings came from wallets: it was never counted as an expense, so it has no line, and taking it back must
// not lower the expenses. A withdrawal first takes back the money that was counted, then the older money. Its line has
// the first part only, and there is no line when that is 0.
// The contributions are read in the order they were added, so a new one never changes the lines before it; taking one
// away can change the withdrawals after it.
// Returns a Map from the id of a contribution (a string) to the amount of its line, 0 for no line.
export function lineAmounts(contributions, defaultWalletId) {
  const amounts = new Map();
  const wallets = new Map();
  for (const entry of contributions) {
    const wallet = walletOf(entry, defaultWalletId);
    if (!wallets.has(wallet)) wallets.set(wallet, { counted: 0, older: 0 });
    const money = wallets.get(wallet);
    if (!entry.walletId) {
      money.older += entry.amount;
      amounts.set(String(entry._id), 0);
      continue;
    }
    // What a withdrawal takes beyond the counted money comes out of the older money, as far as there is some
    const beyond = Math.max(0, -entry.amount - Math.max(0, money.counted));
    const fromOlder = Math.min(beyond, Math.max(0, money.older));
    money.older -= fromOlder;
    money.counted += entry.amount + fromOlder;
    amounts.set(String(entry._id), entry.amount + fromOlder);
  }
  return amounts;
}
