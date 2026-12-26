import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { getGoals } from '../api/goals.js';
import { getWallets } from '../api/wallets.js';
import { getErrorMessage } from '../api/axios.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatVnd } from '../utils/format.js';
import PageHeader from '../components/PageHeader/PageHeader.jsx';
import { HeroStat, HeroStats } from '../components/PageHeader/HeroStat.jsx';
import Button from '../components/Button/Button.jsx';
import EmptyState from '../components/EmptyState/EmptyState.jsx';
import LoadingState from '../components/LoadingState/LoadingState.jsx';
import ErrorState from '../components/ErrorState/ErrorState.jsx';
import Reveal from '../components/Motion/Reveal.jsx';
import GoalCard from './goals/GoalCard.jsx';
import GoalFormDialog from './goals/GoalFormDialog.jsx';
import MoneyDialog from './goals/MoneyDialog.jsx';
import HistoryDialog from './goals/HistoryDialog.jsx';
import DeleteGoalDialog from './goals/DeleteGoalDialog.jsx';
import { useLiveRefresh } from '../hooks/useLiveRefresh.js';
import { useLoad } from '../hooks/useLoad.js';
import styles from './GoalsPage.module.css';

// Savings ("Tiết kiệm"): a grid of savings goal cards. The API sorts them: goals still to reach first (nearest deadline
// first), completed last. Money is set aside from an account (it stays there but is no longer available) and can be
// taken back to it; the accounts with their available money come from GET /wallets.
export default function GoalsPage() {
  const { t } = useTranslation();
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  // "Try again" changes this, which runs the effect again
  const [reloadKey, setReloadKey] = useState(0);
  // The accounts the money comes from, with what each has available
  const wallets = useLoad(getWallets, []);
  // The open dialog: null, { form: goal } (goal = null for a new one), { money: goal, mode: 'add' | 'withdraw' }
  // (money: null asks which goal receives it),
  // { history: goal } or { delete: goal }
  const [dialog, setDialog] = useState(null);
  const toast = useToast();
  // Counts the changes this page makes to the list itself. A list asked for before one of them can arrive after it,
  // without it: that answer is not used (the effect below asks again).
  const localChanges = useRef(0);

  useEffect(() => {
    let cancelled = false; // StrictMode runs effects twice in dev; ignore the first run's answer
    const changesBefore = localChanges.current;
    getGoals()
      .then((data) => {
        if (cancelled) return;
        if (localChanges.current !== changesBefore) {
          setReloadKey((key) => key + 1);
          return;
        }
        setGoals(data);
        setLoadError('');
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // Another device changed something: the cards change in place, an open dialog stays open
  // "transactions" too: deleting a savings line there takes its money back from the goal
  useLiveRefresh(['goals', 'transactions'], () => setReloadKey((key) => key + 1));
  useLiveRefresh(['wallets', 'transactions'], wallets.refresh);

  function retry() {
    setLoading(true);
    setLoadError('');
    setReloadKey((key) => key + 1);
  }

  // Shows the goal the API returned right away (a new goal at the top, a known goal in place), then asks for the
  // list again in the background: a new deadline or saving money can complete a goal, which changes its place in the order.
  // A failed background request is ignored; the card is already up to date.
  function showSaved(saved) {
    localChanges.current += 1;
    const changesNow = localChanges.current;
    setGoals((list) => (list.some((g) => g._id === saved._id) ? list.map((g) => (g._id === saved._id ? saved : g)) : [saved, ...list]));
    getGoals()
      .then((data) => {
        if (localChanges.current === changesNow) setGoals(data);
      })
      .catch(() => {});
  }

  function handleFormSaved(saved) {
    toast.success(dialog.form ? t('goals.updated') : t('goals.added'));
    setDialog(null);
    showSaved(saved);
  }

  function handleMoneySaved(saved) {
    toast.success(dialog.mode === 'withdraw' ? t('goals.withdrawn') : t('goals.moneyAdded'));
    setDialog(null);
    showSaved(saved);
    // The money available in the account changed
    wallets.refresh();
  }

  function handleDeleted(goal) {
    toast.success(t('goals.deleted'));
    setDialog(null);
    localChanges.current += 1;
    setGoals((list) => list.filter((g) => g._id !== goal._id));
    wallets.refresh();
  }

  const ready = !loading && !loadError;
  const completedCount = goals.filter((g) => g.completed).length;
  const totalSaved = goals.reduce((sum, g) => sum + g.savedAmount, 0);
  const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);

  // The page shows one of four states: loading, error, empty or the grid.
  function renderContent() {
    if (loading) return <LoadingState skeleton="cards">{t('goals.loading')}</LoadingState>;
    if (loadError) return <ErrorState message={loadError} onRetry={retry} />;

    if (goals.length === 0) {
      return (
        <EmptyState
          icon="piggyBank"
          title={t('goals.emptyTitle')}
          text={t('goals.emptyText')}
        >
          <Button needsNetwork icon="plus" onClick={() => setDialog({ form: null })}>
            {t('goals.new')}
          </Button>
        </EmptyState>
      );
    }

    return (
      <ul className={styles.grid}>
        {goals.map((goal, index) => (
          <Reveal as="li" key={goal._id} index={index}>
            <GoalCard
              goal={goal}
              onAddMoney={(g) => setDialog({ money: g, mode: 'add' })}
              onWithdraw={(g) => setDialog({ money: g, mode: 'withdraw' })}
              onHistory={(g) => setDialog({ history: g })}
              onEdit={(g) => setDialog({ form: g })}
              onDelete={(g) => setDialog({ delete: g })}
            />
          </Reveal>
        ))}
      </ul>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        icon="piggyBank"
        title={t('nav.goals')}
        subtitle={
          ready
            ? `${t('goals.count', { count: goals.length })} · ${t('goals.completedCount', { count: completedCount })}`
            : undefined
        }
        subtitleReserve={ready ? undefined : `${t('goals.count', { count: 10 })} · ${t('goals.completedCount', { count: 1 })}`}
        stats={
          ready && goals.length > 0 ? (
            <HeroStats label={t('nav.goals')}>
              <HeroStat tone="income" icon="sprout" label={t('goals.totalSaved')} value={formatVnd(totalSaved)} />
              <HeroStat icon="piggyBank" label={t('goals.totalTarget')} value={formatVnd(totalTarget)} />
            </HeroStats>
          ) : null
        }
      >
        <Button
          needsNetwork
          variant="secondary"
          icon="piggyBank"
          onClick={() => setDialog({ money: null, mode: 'add' })}
          disabled={!ready || goals.length === 0}
        >
          {t('goals.addMoneyAny')}
        </Button>
        <Button needsNetwork icon="plus" onClick={() => setDialog({ form: null })} disabled={!ready}>
          {t('goals.new')}
        </Button>
      </PageHeader>

      {renderContent()}

      <AnimatePresence>
        {dialog && 'form' in dialog && (
          <GoalFormDialog key="form" goal={dialog.form} onSaved={handleFormSaved} onClose={() => setDialog(null)} />
        )}
        {dialog && 'money' in dialog && (
          <MoneyDialog
            key="money"
            goal={dialog.money}
            goals={goals}
            wallets={wallets.data}
            walletsFailed={Boolean(wallets.error)}
            onReloadWallets={wallets.reload}
            mode={dialog.mode}
            onSaved={handleMoneySaved}
            onClose={() => setDialog(null)}
          />
        )}
        {dialog?.history && (
          <HistoryDialog
            key="history"
            goal={dialog.history}
            onChanged={(saved) => {
              showSaved(saved);
              wallets.refresh();
            }}
            onClose={() => setDialog(null)}
          />
        )}
        {dialog?.delete && (
          <DeleteGoalDialog key="delete" goal={dialog.delete} onDeleted={handleDeleted} onClose={() => setDialog(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}
