import type { MenuPlace } from '../../components/ActionMenu/ActionMenu.tsx';
import type { Transaction } from '../../api/types.ts';
import type { QuickEdit, QuickField } from './useQuickEdit.ts';

// What a row of the list can ask for
export interface RowActions {
  onOpen: (transaction: Transaction, amount?: Element | null) => void; // amount: on screen, when the row was pressed
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
  onTagClick: (tag: string) => void;
  onToggle?: (id: string, range?: boolean) => void;
  onMenu: (transaction: Transaction, place: MenuPlace) => void;
  onQuickField: (transaction: Transaction, field: QuickField | null) => void;
  onQuickEdit: QuickEdit;
}
