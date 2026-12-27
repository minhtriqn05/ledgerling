import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Wallet } from '../../api/types.ts';
import { formatPercent } from '../../utils/format.ts';
import { walletTotals } from '../../utils/wallets.ts';
import LargeAmount from '../../components/Amount/LargeAmount.tsx';
import Vnd from '../../components/Amount/Vnd.tsx';
import Legend from '../../components/Chart/Legend.tsx';
import Skeleton, { WaitingText } from '../../components/Skeleton/Skeleton.tsx';
import styles from './WalletsTotal.module.css';

const MOST_PIECES = 4;

const sumOf = (pieces: { amount: number }[]) => pieces.reduce((sum, { amount }) => sum + amount, 0);

// The largest first. With many wallets the small ones are one piece together: a bar of ten colors says nothing.
function piecesOf(wallets: Wallet[], othersName: string) {
  const pieces = wallets
    .map(({ _id, name, color, balance }) => ({ key: _id, name, color, amount: balance }))
    .sort((a, b) => b.amount - a.amount);
  if (pieces.length <= MOST_PIECES) return pieces;
  const others = pieces.splice(MOST_PIECES - 1);
  return [...pieces, { key: 'others', name: othersName, color: 'var(--color-hero-text-soft)', amount: sumOf(others) }];
}

// The money that is really there (Số dư thực tế), not the big number beside it: so the split has a title of its own
function SplitBox({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className={styles.split}>
      <span className="eyebrow">{t('wallets.actualByWallet')}</span>
      {children}
    </div>
  );
}

// A thin bar with how the balance is split between the wallets that hold money, and their shares in words below
function Split({ wallets }: { wallets: Wallet[] }) {
  const { t } = useTranslation();
  const pieces = piecesOf(wallets, t('wallets.others'));
  const held = sumOf(pieces);
  return (
    <SplitBox>
      <span className={styles.bar} aria-hidden="true">
        {pieces.map(({ key, color, amount }) => (
          <i key={key} style={{ flexGrow: amount, background: color }} />
        ))}
      </span>
      <Legend
        compact
        items={pieces.map(({ amount, ...piece }) => ({ ...piece, value: <b>{formatPercent(Math.round((amount / held) * 100))}</b> }))}
      />
    </SplitBox>
  );
}

const WAITING = [{ key: 'waiting', name: <WaitingText width="9em" /> }];

// The place of the split while the wallets load
function WaitingSplit() {
  return (
    <SplitBox>
      <Skeleton height="10px" round />
      <Legend compact aria-hidden="true" items={WAITING} />
    </SplitBox>
  );
}

// The numbers of the Wallets page: the money that can be used in all the wallets together, the two numbers behind it (the
// balance and what is set aside for savings), and how the balance is split between the wallets.
// wallets: null while they load, then only the numbers are missing.
export default function WalletsTotal({ wallets }: { wallets: Wallet[] | null }) {
  const { t } = useTranslation();
  const totals: Partial<ReturnType<typeof walletTotals>> = wallets ? walletTotals(wallets) : {};
  const holding = wallets?.filter((wallet) => wallet.balance > 0);

  return (
    <section className={styles.total} aria-label={t('wallets.totalAll')}>
      <div className={styles.numbers}>
        <span className="eyebrow">{t('wallets.availableAll')}</span>
        <strong data-testid="wallets-available">
          {wallets ? <LargeAmount value={totals.available!} /> : <WaitingText />}
        </strong>
        <span className={styles.details}>
          <span>
            {t('wallets.actual')} <b data-testid="wallets-total"><Vnd value={totals.balance} /></b>
          </span>
          <span>
            {t('wallets.saved')} <b data-testid="wallets-saved"><Vnd value={totals.saved} /></b>
          </span>
        </span>
      </div>
      {!wallets && <WaitingSplit />}
      {holding && holding.length > 0 && <Split wallets={holding} />}
    </section>
  );
}
