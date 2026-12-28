import { useLayoutEffect, useRef, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import Vnd from '../Amount/Vnd.tsx';
import RollingNumber from '../Amount/RollingNumber.tsx';
import Icon, { type IconName } from '../Icon.tsx';
import styles from './ThreeBalances.module.css';

export interface Balances {
  available?: number;
  saved?: number;
  balance?: number;
}

export type BalanceName = keyof Balances;

// The three numbers that are easy to mix up. Everywhere in the app each one keeps its icon, its color and its words.
export const BALANCES: Record<BalanceName, { icon: IconName; label: string; note: string }> = {
  available: { icon: 'wallet', label: 'wallets.available', note: 'balances.available' },
  saved: { icon: 'piggyBank', label: 'wallets.saved', note: 'balances.saved' },
  balance: { icon: 'bank', label: 'wallets.actual', note: 'balances.balance' },
};
const NAMES = Object.keys(BALANCES) as BalanceName[];

// The bar that shows how the three belong together: what can be used and what is set aside are the balance
export function BalanceBar({ available = 0, saved = 0, className = '' }: Balances & { className?: string }) {
  return (
    <span className={`${styles.bar} ${className}`} aria-hidden="true">
      <i style={{ flexGrow: Math.max(available, 0) }} />
      {saved > 0 && <i style={{ flexGrow: saved }} />}
    </span>
  );
}

// Two long amounts first stand closer, and then one below the other. Only the browser knows how wide they are: it depends on the
// language and on how large the letters of the device are.
function useSqueeze(ref: RefObject<HTMLDListElement | null>, words: string) {
  useLayoutEffect(() => {
    const list = ref.current!;
    const fit = () => {
      const tooWide = () => list.scrollWidth > list.clientWidth + 1;
      delete list.dataset.fit;
      if (tooWide()) list.dataset.fit = 'close';
      if (tooWide()) list.dataset.fit = 'stacked';
    };
    fit();
    if (!window.ResizeObserver) return undefined;
    const observer = new ResizeObserver(fit);
    observer.observe(list.parentElement!);
    return () => observer.disconnect();
  }, [ref, words]);
}

interface OnGlassProps {
  names: BalanceName[];
  balances: Balances;
  testId: string;
}

function OnGlass({ names, balances, testId }: OnGlassProps) {
  const { t, i18n } = useTranslation();
  const ref = useRef<HTMLDListElement>(null);
  useSqueeze(ref, `${i18n.language} ${names.map((name) => balances[name]).join(' ')}`);

  return (
    <div className={styles.glass}>
      <BalanceBar {...balances} className={styles.wide} />
      <dl ref={ref}>
        {names.map((name) => (
          <div key={name} data-balance={name}>
            <dt>
              <Icon name={BALANCES[name].icon} size={17} />
              {t(BALANCES[name].label)}
            </dt>
            <dd data-testid={`${testId}-${name}`}>
              <Vnd value={balances[name]} />
            </dd>
            <dd className={styles.note}>{t(BALANCES[name].note)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

interface ThreeBalancesProps {
  lead: BalanceName;
  leadLabel?: string;
  balances: Balances;
  alone?: boolean;
  testId: string;
}

// The head of the Dashboard, of Savings and of Wallets: the number that page is about, large, and the other two on glass below it.
// leadLabel: other words for the first one. alone: without the other two, while an account is still empty. testId: the numbers are found as <testId>-available, -saved and -balance.
export default function ThreeBalances({ lead, leadLabel, balances, alone = false, testId }: ThreeBalancesProps) {
  const { t } = useTranslation();

  return (
    <>
      <p className={styles.label} data-balance={lead}>
        {leadLabel ?? t(BALANCES[lead].label)}
      </p>
      <RollingNumber value={balances[lead]} testId={`${testId}-${lead}`} />
      {!alone && <OnGlass names={NAMES.filter((name) => name !== lead)} balances={balances} testId={testId} />}
    </>
  );
}
