import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../utils/format.js';
import { amountTone, categoryName, formatTransactionAmount, isSavingLine, transactionTitle } from '../../utils/transactionKinds.js';
import BackButton from '../../components/BackButton/BackButton.jsx';
import Breadcrumbs from '../../components/Breadcrumbs/Breadcrumbs.jsx';
import Drawer from '../../components/Drawer/Drawer.jsx';
import Button from '../../components/Button/Button.jsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import Icon from '../../components/Icon.jsx';
import styles from './TransactionDrawer.module.css';

// The details of one transaction, opened by a click on its row. onEdit and onDelete do what the row buttons do.
// A debt transaction names its debt (and links to the Debts page), a savings line its goal. A savings line cannot be
// edited, so it has no Edit button; a note says what Delete does with its money. Edit gets the focus when the drawer opens,
// never Delete: without Edit it is the first button of the drawer, "Back", so a second Enter deletes nothing.
export default function TransactionDrawer({ transaction, onEdit, onDelete, onClose }) {
  const { t } = useTranslation();
  const { category, wallet, type, date, note, tags = [], recurringRuleId, debt, goal } = transaction;
  const saving = isSavingLine(transaction);
  const typeLabel = type === 'debt' ? `${t('common.debt')} · ${t(`categories.kind.${transaction.debtKind}`)}` : t(`common.${type}`);

  return (
    <Drawer
      title={t('transactions.details')}
      onClose={onClose}
      above={
        <div className={styles.above}>
          <BackButton onClick={onClose} />
          <Breadcrumbs />
        </div>
      }
    >
      <div className={`${styles.hero} ${styles[amountTone(transaction)]}`}>
        <CategoryMark category={category} size="lg" />
        <strong className={styles.amount}>{formatTransactionAmount(transaction)}</strong>
        <span className={styles.heroNote}>{transactionTitle(t, transaction)}</span>
      </div>

      <dl className={styles.facts}>
        <div>
          <dt>{t('common.category')}</dt>
          <dd>{categoryName(t, transaction)}</dd>
        </div>
        <div>
          <dt>{t('common.type')}</dt>
          <dd>{saving ? t('transactions.label.saving') : typeLabel}</dd>
        </div>
        {debt && (
          <div>
            <dt>{t('transactions.debt.of')}</dt>
            <dd>
              <Link to="/debts">{debt.person}</Link>
            </dd>
          </div>
        )}
        {goal && (
          <div>
            <dt>{t('transactions.savingOf')}</dt>
            <dd>
              <Link to="/savings">{goal.name}</Link>
            </dd>
          </div>
        )}
        {wallet && (
          <div>
            <dt>{t('wallets.wallet')}</dt>
            <dd>{wallet.name}</dd>
          </div>
        )}
        <div>
          <dt>{t('common.date')}</dt>
          <dd>{formatDate(date)}</dd>
        </div>
        <div>
          <dt>{t('common.note')}</dt>
          <dd>{note || '—'}</dd>
        </div>
        <div>
          <dt>{t('common.tags')}</dt>
          <dd>{tags.length > 0 ? tags.map((tag) => `#${tag}`).join(' ') : '—'}</dd>
        </div>
        {recurringRuleId && (
          <div>
            <dt>{t('transactions.recurringLabel')}</dt>
            <dd className={styles.recurring}>
              <Icon name="repeat" size={14} />
              {t('transactions.fromRule')}
            </dd>
          </div>
        )}
      </dl>

      {saving && <p className={styles.lockedNote}>{t(`transactions.savingLocked.${transaction.amount < 0 ? 'withdrawal' : 'deposit'}`)}</p>}

      <div className={styles.actions}>
        {!saving && (
          <Button needsNetwork variant="secondary" icon="edit" block onClick={() => onEdit(transaction)} data-autofocus>
            {t('common.edit')}
          </Button>
        )}
        <Button needsNetwork variant="danger" icon="trash" block onClick={() => onDelete(transaction)}>
          {t('common.delete')}
        </Button>
      </div>
    </Drawer>
  );
}
