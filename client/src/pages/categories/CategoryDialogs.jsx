import { useTranslation } from 'react-i18next';
import OpenDialogs from '../../components/Dialog/OpenDialogs.jsx';
import DeleteCategoryDialog from './DeleteCategoryDialog.jsx';

// The dialog of the Categories page: delete { category }. The form of a category stands on the page itself.
export default function CategoryDialogs({ dialogs, onDeleted }) {
  const { t } = useTranslation();

  function renderDelete({ category }, close, done) {
    function handleDeleted() {
      onDeleted(category);
      done(t('categories.deleted'));
    }
    return <DeleteCategoryDialog category={category} onDeleted={handleDeleted} onClose={close} />;
  }

  return <OpenDialogs dialogs={dialogs} delete={renderDelete} />;
}
