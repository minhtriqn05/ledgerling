import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import { formatPercent, formatSignedVnd, formatVnd } from '../../utils/format.ts';
import { useOnScreen } from '../../hooks/useOnScreen.ts';
import { DAY, FOOD, FOOD_BUDGET, LOAN } from './example.ts';
import ExampleCard, { Amount, Line, Typed, Used } from './ExampleCard.tsx';
import styles from './CardStack.module.css';

const TURN_MS = 2900;
const COUNT = 3;

function QuickLineCard() {
  const { t } = useTranslation();
  return (
    <ExampleCard title={t('welcome.cards.line')}>
      <Typed>{t('welcome.cards.coffee')}</Typed>
      <Line mark={<CategoryMark category={FOOD} size={34} />} end={formatSignedVnd(DAY.coffee, 'expense')}>
        {t('welcome.cards.foodToday')}
      </Line>
    </ExampleCard>
  );
}

function BudgetCard() {
  const { t } = useTranslation();
  const { limit, used } = FOOD_BUDGET;
  const percent = (used / limit) * 100;
  return (
    <ExampleCard title={t('welcome.cards.budget')}>
      <Amount>{formatVnd(used)}</Amount>
      <Used percent={percent} label={t('welcome.cards.budget')} color="var(--color-income)" />
      <Line end={t('welcome.cards.left', { amount: formatVnd(limit - used) })}>
        {t('welcome.cards.used', { percent: formatPercent(percent) })}
      </Line>
    </ExampleCard>
  );
}

function LoanCard() {
  const { t } = useTranslation();
  return (
    <ExampleCard title={t('welcome.cards.owes')}>
      <Amount>{formatVnd(LOAN.lent)}</Amount>
      <Line end="">{t('welcome.cards.due', { date: '31/12' })}</Line>
    </ExampleCard>
  );
}

// Three cards on a pile. The upper one goes to the bottom every few seconds, while the pile is in the window and until each one
// was on top: after that it rests.
export default function CardStack() {
  const { t } = useTranslation();
  const ref = useRef<HTMLUListElement>(null);
  const seen = useOnScreen(ref);
  const [turn, setTurn] = useState(0);
  const isTurning = seen && turn < COUNT;

  useEffect(() => {
    if (!isTurning || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setTimeout(() => setTurn(turn + 1), TURN_MS);
    return () => clearTimeout(timer);
  }, [isTurning, turn]);

  return (
    <ul ref={ref} className={styles.stack} aria-label={t('welcome.cards.label')}>
      {[QuickLineCard, BudgetCard, LoanCard].map((Card, index) => (
        <li key={index} data-place={(index - turn + COUNT * 2) % COUNT}>
          <Card />
        </li>
      ))}
    </ul>
  );
}
