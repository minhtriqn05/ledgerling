import { useTranslation } from 'react-i18next';
import type { Category } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import DeleteCategoryDialog from './DeleteCategoryDialog.tsx';

// The dialog of the Categories page: delete { category }. The form of a category stands on the page itself.
export default function CategoryDialogs({ dialogs, onDeleted }: { dialogs: Dialogs; onDeleted: (category: Category) => void }) {
  const { t } = useTranslation();

  function renderDelete({ category }: { category: Category }, close: () => void, done: (message: string) => void) {
    function handleDeleted() {
      onDeleted(category);
      done(t('categories.deleted'));
    }
    return <DeleteCategoryDialog category={category} onDeleted={handleDeleted} onClose={close} />;
  }

  return <OpenDialogs dialogs={dialogs} delete={renderDelete} />;
}
