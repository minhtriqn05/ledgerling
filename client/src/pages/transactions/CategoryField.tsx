import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import CategoryChips from '../../components/Form/CategoryChips.tsx';
import FieldGroup from '../../components/Form/FieldGroup.tsx';
import Hint from '../../components/Form/Hint.tsx';
import Icon from '../../components/Icon.tsx';
import { PAYMENT_KIND_OF_TYPE } from '../../utils/debts.ts';
import CategoriesOfType, { type CategoriesAnswer, type ChipChoice } from './CategoriesOfType.tsx';
import styles from './TransactionFormDialog.module.css';

interface CategoryFieldProps extends ChipChoice {
  transaction: Transaction | null;
  type: 'income' | 'expense';
  categories: CategoriesAnswer;
}

// The usual categories of the type, then the debt categories that work on this side (Trả nợ / Thu nợ).
// A debt transaction keeps its debt kind, so its edit only offers the categories of that kind. A usual transaction has no
// debt kind and cannot become a debt payment by an edit, so no debt category is offered there.
// categories: what useAnswer gives for them. The other props are those of CategoryChips (selectedId, onSelect, disabled).
export default function CategoryField({ transaction, type, categories, ...chips }: CategoryFieldProps) {
  const { t } = useTranslation();
  const isDebt = transaction?.type === 'debt';
  const debtKind = transaction ? transaction.debtKind : PAYMENT_KIND_OF_TYPE[type];
  const debtCategories = (categories.data ?? []).filter((category) => category.type === 'debt' && category.debtKind === debtKind);

  return (
    <FieldGroup name="categoryId" label={t('common.category')}>
      {!isDebt && <CategoriesOfType type={type} categories={categories} {...chips} />}
      {debtCategories.length > 0 && (
        <div className={styles.debtGroup}>
          {!isDebt && (
            <span className={styles.groupLabel}>
              <Icon name="debt" size={14} />
              {t('common.debt')}
            </span>
          )}
          <CategoryChips categories={debtCategories} {...chips} />
        </div>
      )}
      {!transaction && (
        <Hint>
          <Trans i18nKey="transactions.debt.newDebt" components={{ a: <Link to="/debts" /> }} />
        </Hint>
      )}
    </FieldGroup>
  );
}
