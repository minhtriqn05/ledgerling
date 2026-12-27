import type { MouseEvent } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { allGoals, allWallets, budgetsOf } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { getStartedSteps } from '../../utils/onboarding.ts';
import { currentMonth } from '../../utils/vnDate.ts';
import { isUnset } from '../../utils/wallets.ts';
import Card, { CardHeader } from '../../components/Card/Card.tsx';
import Icon from '../../components/Icon.tsx';
import IconButton from '../../components/IconButton/IconButton.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import styles from './GetStarted.module.css';

interface GetStartedProps {
  hasTransactions?: boolean;
  onClose?: () => void; // once there are transactions the card can be closed, and goes by itself when all is done
}

// "Get started" card of a new account: four steps (what is in the wallet, the first transaction, a budget, a savings goal) with a
// tick once each one is done. When a request fails, its step just stays unticked.
// Each step links to the page where it is done; the first transaction is written right here, in Quick add.
export default function GetStarted({ hasTransactions = false, onClose }: GetStartedProps) {
  const { t } = useTranslation();
  const { openQuickAdd } = useOutletContext<{ openQuickAdd?: () => void } | undefined>() ?? {};
  const { data: wallets } = useAnswer(allWallets);
  const { data: budgets } = useAnswer(budgetsOf(currentMonth()));
  const { data: goals } = useAnswer(allGoals);

  const hasMoney = wallets?.some((wallet) => !isUnset(wallet)) ?? false;
  const steps = getStartedSteps({ hasMoney, hasTransactions, budgetCount: budgets?.length ?? 0, goalCount: goals?.length ?? 0 });
  const doneCount = steps.filter((step) => step.done).length;
  if (onClose && doneCount === steps.length) return null;

  function handleStep(event: MouseEvent, key: string) {
    if (key !== 'transaction' || !openQuickAdd || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    openQuickAdd();
  }

  return (
    <Card data-testid="get-started">
      <CardHeader title={t('onboarding.title')} subtitle={t('onboarding.subtitle')}>
        <span className={styles.progress}>{t('onboarding.progress', { done: doneCount, total: steps.length })}</span>
        {onClose && <IconButton icon="x" label={t('common.close')} onClick={onClose} />}
      </CardHeader>

      <ol className={styles.steps}>
        {steps.map((step, index) => (
          <li key={step.key} className={step.done ? `${styles.step} ${styles.done}` : styles.step} data-done={step.done}>
            <span className={styles.mark} aria-hidden="true">
              {step.done ? <Icon name="check" size={16} /> : index + 1}
            </span>
            <div className={styles.text}>
              <Link to={step.to} className={styles.link} onClick={(event) => handleStep(event, step.key)}>
                {t(`onboarding.steps.${step.key}.title`)}
              </Link>
              <p>{t(`onboarding.steps.${step.key}.text`)}</p>
            </div>
            {/* The tick in words, so it is not the only signal */}
            <SrOnly>{step.done ? t('onboarding.done') : t('onboarding.todo')}</SrOnly>
            <span className={styles.chevron}>
              <Icon name="chevronRight" size={16} />
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
