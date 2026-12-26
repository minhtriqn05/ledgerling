import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { allGoals, budgetsOf } from '../../data/queries.js';
import { useAnswer } from '../../data/useAnswer.js';
import { getStartedSteps } from '../../utils/onboarding.js';
import { currentMonth } from '../../utils/vnDate.js';
import Card, { CardHeader } from '../../components/Card/Card.jsx';
import Icon from '../../components/Icon.jsx';
import SrOnly from '../../components/SrOnly/SrOnly.jsx';
import styles from './GetStarted.module.css';

// "Get started" card of an empty Dashboard: three steps (first transaction, a budget, a savings goal) with a tick
// once each one is done. When a request fails, its step just stays unticked.
// Each step links to the page where it is done.
// hasTransactions ticks the first step. The Dashboard shows this card only while there are none.
export default function GetStarted({ hasTransactions = false }) {
  const { t } = useTranslation();
  const { data: budgets } = useAnswer(budgetsOf(currentMonth()));
  const { data: goals } = useAnswer(allGoals);

  const steps = getStartedSteps({ hasTransactions, budgetCount: budgets?.length ?? 0, goalCount: goals?.length ?? 0 });
  const doneCount = steps.filter((step) => step.done).length;

  return (
    <Card data-testid="get-started">
      <CardHeader icon="sprout" tone="mint" title={t('onboarding.title')} subtitle={t('onboarding.subtitle')}>
        <span className={styles.progress}>{t('onboarding.progress', { done: doneCount, total: steps.length })}</span>
      </CardHeader>

      <ol className={styles.steps}>
        {steps.map((step, index) => (
          <li key={step.key} className={step.done ? `${styles.step} ${styles.done}` : styles.step} data-done={step.done}>
            <span className={styles.mark} aria-hidden="true">
              {step.done ? <Icon name="check" size={16} /> : index + 1}
            </span>
            <div className={styles.text}>
              <Link to={step.to} className={styles.link}>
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
