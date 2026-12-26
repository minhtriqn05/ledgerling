import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/axios.js';
import { deleteCategory, getCategories } from '../../api/categories.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { useLoad } from '../../hooks/useLoad.js';

// Same order as the API: by name, ignoring upper / lower case.
function sortByName(list) {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

// The categories of every type
export function useCategories() {
  const { t } = useTranslation();
  const toast = useToast();
  const { data, loading, error, reload, refresh, change } = useLoad(getCategories, []);

  // Another device changed something: the cards change in place, the form on the right is left alone
  useLiveRefresh('categories', refresh);

  function showSaved(saved) {
    change((list) => sortByName([...list.filter((category) => category._id !== saved._id), saved]));
  }

  // Resolves to true once the category is gone
  async function remove(category) {
    try {
      await deleteCategory(category._id);
      change((list) => list.filter((other) => other._id !== category._id));
      toast.success(t('categories.deleted'));
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err)); // e.g. "Category still has transactions"
      return false;
    }
  }

  return { list: data ?? [], loading, error, reload, showSaved, remove };
}
