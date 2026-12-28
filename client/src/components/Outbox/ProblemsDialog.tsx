import { useTranslation } from 'react-i18next';
import { translateApiError } from '../../api/client.ts';
import type { Transaction } from '../../api/types.ts';
import { keepMine, takeTheirs, tryAgain } from '../../outbox/actions.ts';
import type { Entry } from '../../outbox/entry.ts';
import { useOutbox } from '../../outbox/outbox.ts';
import { needDecision } from '../../outbox/queue.ts';
import { formatDate } from '../../utils/format.ts';
import { formatTransactionAmount } from '../../utils/transactionKinds.ts';
import { categoryName, transactionTitle } from '../../utils/transactionNames.ts';
import Button from '../Button/Button.tsx';
import DialogActions from '../Dialog/DialogActions.tsx';
import Modal from '../Modal/Modal.tsx';
import ModalBody from '../Modal/ModalBody.tsx';
import styles from './ProblemsDialog.module.css';

// One of the two versions of a transaction, or that it is gone there
function Version({ title, transaction, other }: { title: string; transaction?: Transaction | null; other?: Transaction | null }) {
  const { t } = useTranslation();
  const factsOf = (from: Transaction) => [
    { name: t('common.amount'), value: formatTransactionAmount(from) },
    { name: t('common.category'), value: categoryName(t, from) },
    { name: t('wallets.wallet'), value: from.wallet?.name ?? '' },
    { name: t('common.date'), value: formatDate(from.date) },
    { name: t('common.note'), value: from.note || '–' },
  ];
  const others = other ? factsOf(other) : [];
  return (
    <section className={styles.version} aria-label={title}>
      <h4>{title}</h4>
      {transaction ? (
        <dl>
          {factsOf(transaction).map(({ name, value }, index) => (
            <div key={name} data-differs={(others.length > 0 && others[index]!.value !== value) || undefined}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>{t('outbox.deleted')}</p>
      )}
    </section>
  );
}

function Conflict({ entry }: { entry: Entry }) {
  const { t } = useTranslation();
  const { after, theirs } = entry;
  return (
    <li className={styles.problem}>
      <h3>{transactionTitle(t, (after ?? entry.before)!)}</h3>
      <p>{t('outbox.conflictText')}</p>
      <div className={styles.versions}>
        <Version title={t('outbox.mine')} transaction={after} other={theirs} />
        <Version title={t('outbox.theirs')} transaction={theirs} other={after} />
      </div>
      <div className={styles.buttons}>
        <Button variant="secondary" size="sm" onClick={() => takeTheirs(entry)}>
          {t('outbox.takeTheirs')}
        </Button>
        <Button size="sm" onClick={() => keepMine(entry)}>
          {t('outbox.keepMine')}
        </Button>
      </div>
    </li>
  );
}

const WHAT = { create: 'outbox.notAdded', update: 'outbox.notChanged', delete: 'outbox.notDeleted' } as const;

function Refusal({ entry }: { entry: Entry }) {
  const { t } = useTranslation();
  const transaction = (entry.after ?? entry.before)!;
  return (
    <li className={styles.problem}>
      <h3>{transactionTitle(t, transaction)}</h3>
      <p>
        {formatTransactionAmount(transaction)} · {formatDate(transaction.date)}
      </p>
      <p>{t(WHAT[entry.kind], { reason: translateApiError(entry.problem) })}</p>
      <div className={styles.buttons}>
        <Button variant="secondary" size="sm" onClick={() => takeTheirs(entry)}>
          {t('outbox.discard')}
        </Button>
        <Button size="sm" onClick={() => tryAgain(entry)}>
          {t('common.tryAgain')}
        </Button>
      </div>
    </li>
  );
}

// The changes the API did not take: made on this device while it did not answer, and changed elsewhere meanwhile, or not allowed any
// more. Nothing is written over and nothing is thrown away without the person.
export default function ProblemsDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const problems = needDecision(useOutbox());

  return (
    <Modal title={t('outbox.needsYou', { count: problems.length })} onClose={onClose}>
      <ModalBody>
        {problems.length === 0 && <p>{t('outbox.allDecided')}</p>}
        <ul className={styles.list}>
          {problems.map((entry) => (entry.state === 'conflict' ? <Conflict key={entry.id} entry={entry} /> : <Refusal key={entry.id} entry={entry} />))}
        </ul>
      </ModalBody>
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
      </DialogActions>
    </Modal>
  );
}
