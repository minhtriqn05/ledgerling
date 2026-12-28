import { useTranslation } from 'react-i18next';
import type { Category } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import CategoryFormDialog from './CategoryFormDialog.tsx';
import DeleteCategoryDialog from './DeleteCategoryDialog.tsx';

// The dialogs of the Categories page: form { category, type } (category = null for a new one), which leads to delete { category }
export default function CategoryDialogs({ dialogs }: { dialogs: Dialogs }) {
  const { t } = useTranslation();
  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ category, type }: { category: Category | null; type: Category['type'] }, close, done) => (
        <CategoryFormDialog
          category={category}
          type={type}
          onSaved={() => done(t(category ? 'categories.updated' : 'categories.added'))}
          onDelete={() => {
            close();
            dialogs.open('delete', { category });
          }}
          onClose={close}
        />
      )}
      delete={({ category }: { category: Category }, close, done) => (
        <DeleteCategoryDialog category={category} onDeleted={() => done(t('categories.deleted'))} onClose={close} />
      )}
    />
  );
}
