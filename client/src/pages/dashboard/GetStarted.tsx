import { useTranslation } from 'react-i18next';
import { allCategories, allWallets, budgetsOf } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { useDialogs } from '../../hooks/useDialogs.ts';
import { resolveCategoryIcon } from '../../utils/categoryIcons.ts';
import { getStartedSteps, type StepName } from '../../utils/onboarding.ts';
import { currentMonth } from '../../utils/vnDate.ts';
import { isUnset } from '../../utils/wallets.ts';
import { useAppOutlet } from '../../components/AppLayout/appOutlet.ts';
import Button from '../../components/Button/Button.tsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import { lazyDialogs } from '../../components/Dialog/lazyDialogs.tsx';
import Icon from '../../components/Icon.tsx';
import IconButton from '../../components/IconButton/IconButton.tsx';
import PageSection from '../../components/PageSection/PageSection.tsx';
import styles from './GetStarted.module.css';

const StepDialogs = lazyDialogs(() => import('./StepDialogs.tsx'));
const PICTURE_SIZE = 88;
const FOOD = 'utensils'; // what most people want a limit for first

interface GetStartedProps {
  hasTransactions?: boolean;
  onClose?: () => void; // once there are transactions the steps can be closed, and go by themselves when all is done
}

// The first steps of a new account: what is in the wallet, the first transaction, a budget. Each one is done right here, in the
// form of its page, and has a tick afterwards. When a request fails, its step just stays unticked.
export default function GetStarted({ hasTransactions = false, onClose }: GetStartedProps) {
  const { t } = useTranslation();
  const { openEntry } = useAppOutlet();
  const dialogs = useDialogs();
  const month = currentMonth();
  const { data: wallets } = useAnswer(allWallets);
  const { data: budgets } = useAnswer(budgetsOf(month));
  const { data: categories } = useAnswer(allCategories, { enabled: budgets?.length === 0 });

  const wallet = wallets?.find((one) => one.isDefault) ?? wallets?.[0];
  const spending = categories?.filter(({ type }) => type === 'expense');
  const category = spending?.find((one) => resolveCategoryIcon(one).picture === FOOD) ?? spending?.[0];
  const hasMoney = wallets?.some((one) => !isUnset(one)) ?? false;
  const steps = getStartedSteps({ hasMoney, hasTransactions, budgetCount: budgets?.length ?? 0 });
  if (onClose && steps.every((step) => step.done)) return null;

  const start: Record<StepName, () => void> = {
    wallet: () => dialogs.open('wallet', { wallet }),
    transaction: () => openEntry(),
    budget: () => dialogs.open('budget', { month, category }),
  };
  const ready = { wallet: Boolean(wallet), transaction: true, budget: Boolean(category) };

  return (
    <PageSection title={t('onboarding.title')} titleHidden={!onClose} actions={onClose && <IconButton icon="x" label={t('common.close')} onClick={onClose} />}>
      <ol className={styles.steps} data-testid="get-started">
        {steps.map(({ key, picture, done }) => (
          <li key={key} data-done={done}>
            <CategoryMark category={{ name: '', icon: picture }} size={PICTURE_SIZE} />
            <h3>{t(`onboarding.steps.${key}.title`, { category: category?.name ?? '' })}</h3>
            <p>{t(`onboarding.steps.${key}.text`)}</p>
            {done ? (
              <span className={styles.done}>
                <Icon name="check" size={18} />
                {t('onboarding.done')}
              </span>
            ) : (
              <Button size="sm" needsNetwork={key !== 'transaction'} disabled={!ready[key]} onClick={start[key]}>
                {t(`onboarding.steps.${key}.action`)}
              </Button>
            )}
          </li>
        ))}
      </ol>
      <StepDialogs dialogs={dialogs} />
    </PageSection>
  );
}
