import { useTranslation } from 'react-i18next';
import type { Category } from '../api/types.ts';
import { allCategories } from '../data/queries.ts';
import { useAnswer } from '../data/useAnswer.ts';
import { useDialogs } from '../hooks/useDialogs.ts';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import ErrorState from '../components/ErrorState/ErrorState.tsx';
import LoadingState from '../components/LoadingState/LoadingState.tsx';
import Page from '../components/Page/Page.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import CategoryList from './categories/CategoryList.tsx';

const CategoryDialogs = lazyDialogs(() => import('./categories/CategoryDialogs.tsx'));

const TYPES: Category['type'][] = ['expense', 'income', 'debt'];
// How many every account starts with
const USUAL = 22;

// The categories of expenses, of incomes and of debts. A press on one opens its form.
export default function CategoriesPage() {
  const { t } = useTranslation();
  const categories = useAnswer(allCategories);
  const dialogs = useDialogs();
  const { data, error } = categories;
  const head = (
    <PageHeader
      object="tiles"
      title={t('nav.categories')}
      subtitle={data && t('categories.count', { count: data.length })}
      subtitleReserve={data ? undefined : t('categories.count', { count: USUAL })}
    />
  );

  return (
    <Page head={head}>
      {error && <ErrorState message={error} onRetry={categories.reload} />}
      {!data && !error && (
        <LoadingState skeleton="cards" count={10} minWidth="118px" height="132px">
          {t('categories.loading')}
        </LoadingState>
      )}
      {data &&
        TYPES.map((type) => (
          <CategoryList
            key={type}
            type={type}
            categories={data}
            onNew={() => dialogs.open('form', { category: null, type })}
            onEdit={(category) => dialogs.open('form', { category, type })}
          />
        ))}
      <CategoryDialogs dialogs={dialogs} />
    </Page>
  );
}
