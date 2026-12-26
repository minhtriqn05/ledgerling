import { useTranslation } from 'react-i18next';
import { deleteCategory } from '../../api/categories.ts';
import type { Category } from '../../api/types.ts';
import { takeFrom } from '../../data/patch.ts';
import { allCategories } from '../../data/queries.ts';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.tsx';

interface DeleteCategoryDialogProps {
  category: Category;
  onDeleted: () => void;
  onClose: () => void;
}

// "Are you sure?" step before a category is deleted. Its card goes at once, and comes back when the API refuses because the
// category still has transactions; onDeleted() runs after the API said OK.
export default function DeleteCategoryDialog({ category, onDeleted, onClose }: DeleteCategoryDialogProps) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      title={t('categories.deleteQuestion')}
      name={category.name}
      details={t(`common.${category.type}`)}
      text={t('categories.deleteText')}
      action={() => deleteCategory(category._id)}
      show={() => takeFrom(allCategories.key, category._id)}
      onDone={onDeleted}
      onClose={onClose}
    />
  );
}
