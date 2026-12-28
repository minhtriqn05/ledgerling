import { useTranslation } from 'react-i18next';
import type { Category, Transaction } from '../../api/types.ts';
import { categoryLabel } from '../../utils/emoji.ts';
import { isSavingLine } from '../../utils/transactionKinds.ts';
import { transactionTitle } from '../../utils/transactionNames.ts';
import ActionMenu, { type MenuPlace } from '../../components/ActionMenu/ActionMenu.tsx';
import MenuItem from '../../components/ActionMenu/MenuItem.tsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import type { RowActions } from './rowActions.ts';
import { quickFieldsOf } from './useQuickEdit.ts';

export interface OpenMenu {
  transaction: Transaction;
  place: MenuPlace;
  choosing?: 'category';
}

interface RowMenuProps extends Omit<RowActions, 'onTagClick' | 'onMenu'> {
  menu: OpenMenu | null;
  categories: Category[];
  onClose: () => void;
}

// What can be done with a row: its three dots and a right click open the same menu. "Change category" opens it again with
// the categories of the same type.
export default function RowMenu({ menu, onClose, ...rest }: RowMenuProps) {
  const { t } = useTranslation();
  const label = menu ? t('common.moreFor', { name: transactionTitle(t, menu.transaction) }) : '';
  return (
    <ActionMenu key={menu?.choosing} place={menu?.place ?? null} label={label} onClose={onClose}>
      {menu && (menu.choosing ? <Categories transaction={menu.transaction} {...rest} /> : <Actions transaction={menu.transaction} {...rest} />)}
    </ActionMenu>
  );
}

type PartProps = Omit<RowMenuProps, 'menu' | 'onClose'> & { transaction: Transaction };

function Categories({ transaction, categories, onQuickEdit }: PartProps) {
  return categories
    .filter(({ type }) => type === transaction.type)
    .map((category) => (
      <MenuItem key={category._id} mark={<CategoryMark category={category} size={26} />} onClick={() => onQuickEdit(transaction, { category })}>
        {categoryLabel(category)}
      </MenuItem>
    ));
}

function Actions({ transaction, onOpen, onEdit, onDelete, onToggle, onQuickField }: PartProps) {
  const { t } = useTranslation();
  const quick = quickFieldsOf(transaction);
  return (
    <>
      <MenuItem icon="eye" hint="Enter" onClick={() => onOpen(transaction)}>
        {t('transactions.menu.open')}
      </MenuItem>
      {!isSavingLine(transaction) && (
        <MenuItem icon="edit" hint="E" onClick={() => onEdit(transaction)}>
          {t('common.edit')}
        </MenuItem>
      )}
      {quick.map((field) => (
        <MenuItem key={field} icon={QUICK_ICONS[field]} hint={field === 'note' ? 'F2' : undefined} onClick={() => onQuickField(transaction, field)}>
          {t(`transactions.menu.${field}`)}
        </MenuItem>
      ))}
      <MenuItem icon="check" hint="X" onClick={() => onToggle(transaction._id)}>
        {t('transactions.menu.select')}
      </MenuItem>
      <MenuItem icon="trash" hint="Del" danger onClick={() => onDelete(transaction)}>
        {t('common.delete')}
      </MenuItem>
    </>
  );
}

const QUICK_ICONS = { note: 'transactions', amount: 'banknote', category: 'categories' } as const;
