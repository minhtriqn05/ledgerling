import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../context/ToastContext.jsx';
import Button from '../components/Button/Button.jsx';
import Page from '../components/Page/Page.jsx';
import PageHeader from '../components/PageHeader/PageHeader.jsx';
import SegmentedControl from '../components/SegmentedControl/SegmentedControl.jsx';
import CategoryForm from './categories/CategoryForm.jsx';
import CategoryList from './categories/CategoryList.jsx';
import { useCategories } from './categories/useCategories.js';
import styles from './CategoriesPage.module.css';

const TYPES = ['expense', 'income', 'debt'];

// The list is on the left (Expense / Income / Debt switch + cards),
// the "New category" / "Edit category" form on the right (below the list on smaller screens).
export default function CategoriesPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const categories = useCategories();
  const { list, loading, error } = categories;
  const [activeType, setActiveType] = useState('expense');
  // The form on the right: which category it edits (null = a new one). A new `key` rebuilds it (see openForm).
  const [form, setForm] = useState({ key: 0, category: null, focus: false });

  // The three groups, with their counts once the list has loaded
  const typeOptions = TYPES.map((type) => {
    const label = t(`common.${type}`);
    const count = list.filter((category) => category.type === type).length;
    return { value: type, label: loading || error ? label : `${label} · ${count}` };
  });

  // Opens the form empty (category = null) or filled in with a category to edit.
  // The new key makes React build a fresh form. focus: put the cursor in the Name field
  // (on phones the browser also scrolls down to the form). The first form has focus: false,
  // so opening the page never jumps.
  function openForm(category, focus = true) {
    setForm((current) => ({ key: current.key + 1, category, focus }));
  }
  const openNewForm = () => openForm(null);

  // The form calls this with the category the API returned (new or updated).
  function handleSaved(saved) {
    toast.success(form.category ? t('categories.updated') : t('categories.added'));
    categories.showSaved(saved);
    setActiveType(saved.type); // show the list it belongs to
    openNewForm();
  }

  // A card calls this once its delete is confirmed.
  async function handleDelete(category) {
    const deleted = await categories.remove(category);
    // If it was open in the form, the form goes back to "New category".
    if (deleted && form.category?._id === category._id) openForm(null, false);
  }

  return (
    <Page>
      <PageHeader title={t('nav.categories')} subtitle={t('categories.subtitle')}>
        <Button needsNetwork icon="plus" onClick={openNewForm}>
          {t('categories.new')}
        </Button>
      </PageHeader>

      <div className={styles.layout} data-loading={loading || undefined}>
        <section className={styles.listColumn} aria-label={t('categories.yours')}>
          <div className={styles.listHeader}>
            <SegmentedControl label={t('categories.typeLabel')} options={typeOptions} value={activeType} onChange={setActiveType} />
          </div>
          <CategoryList categories={categories} type={activeType} onNew={openNewForm} onEdit={openForm} onDelete={handleDelete} />
        </section>

        <CategoryForm
          key={form.key}
          category={form.category}
          defaultType={activeType}
          autoFocus={form.focus}
          onSaved={handleSaved}
          onCancel={openNewForm}
        />
      </div>
    </Page>
  );
}
