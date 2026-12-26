import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../context/ToastContext.jsx';
import { allCategories } from '../data/queries.js';
import { useAnswer } from '../data/useAnswer.js';
import { useDialogs } from '../hooks/useDialogs.js';
import Button from '../components/Button/Button.jsx';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.jsx';
import Page from '../components/Page/Page.jsx';
import PageHeader from '../components/PageHeader/PageHeader.jsx';
import CountedLabel from '../components/SegmentedControl/CountedLabel.jsx';
import SegmentedControl from '../components/SegmentedControl/SegmentedControl.jsx';
import CategoryForm from './categories/CategoryForm.jsx';
import CategoryList from './categories/CategoryList.jsx';
import styles from './CategoriesPage.module.css';

const CategoryDialogs = lazyDialogs(() => import('./categories/CategoryDialogs.jsx'));

// The three groups, and how many of each every account starts with
const TYPES = [
  { type: 'expense', usual: 10 },
  { type: 'income', usual: 8 },
  { type: 'debt', usual: 4 },
];

// The list is on the left (Expense / Income / Debt switch + cards),
// the "New category" / "Edit category" form on the right (below the list on smaller screens).
export default function CategoriesPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const categories = useAnswer(allCategories);
  const dialogs = useDialogs();
  const [activeType, setActiveType] = useState('expense');
  // The form on the right: which category it edits (null = a new one). A new `key` rebuilds it (see openForm).
  const [form, setForm] = useState({ key: 0, category: null, focus: false });

  const typeOptions = TYPES.map(({ type, usual }) => ({
    value: type,
    label: (
      <CountedLabel count={categories.data?.filter((category) => category.type === type).length} usual={usual}>
        {t(`common.${type}`)}
      </CountedLabel>
    ),
  }));

  // Opens the form empty (category = null) or filled in with a category to edit.
  // The new key makes React build a fresh form. focus: put the cursor in the Name field
  // (on phones the browser also scrolls down to the form). The first form has focus: false,
  // so opening the page never jumps.
  function openForm(category, focus = true) {
    setForm((current) => ({ key: current.key + 1, category, focus }));
  }
  const openNewForm = () => openForm(null);

  // The API has saved the category of the form. Another form can be open by now, with something typed in it: that one stays.
  function handleSaved() {
    toast.success(form.category ? t('categories.updated') : t('categories.added'));
    setForm((current) => (current.key === form.key ? { key: current.key + 1, category: null, focus: true } : current));
  }

  // A category that is open in the form is gone: the form goes back to "New category"
  function handleDeleted({ _id }) {
    setForm((current) => (current.category?._id === _id ? { key: current.key + 1, category: null, focus: false } : current));
  }

  return (
    <Page>
      <PageHeader icon="categories" title={t('nav.categories')} subtitle={t('categories.subtitle')}>
        <Button needsNetwork icon="plus" onClick={openNewForm}>
          {t('categories.new')}
        </Button>
      </PageHeader>

      <div className={styles.layout} data-loading={categories.loading || undefined}>
        <section className={styles.listColumn} aria-label={t('categories.yours')}>
          <div className={styles.listHeader}>
            <SegmentedControl label={t('categories.typeLabel')} options={typeOptions} value={activeType} onChange={setActiveType} />
          </div>
          <CategoryList
            categories={categories}
            type={activeType}
            onNew={openNewForm}
            onEdit={openForm}
            onDelete={(category) => dialogs.open('delete', { category })}
          />
        </section>

        <CategoryForm
          key={form.key}
          category={form.category}
          defaultType={activeType}
          autoFocus={form.focus}
          onShow={setActiveType}
          onSaved={handleSaved}
          onCancel={openNewForm}
        />
      </div>
      <CategoryDialogs dialogs={dialogs} onDeleted={handleDeleted} />
    </Page>
  );
}
