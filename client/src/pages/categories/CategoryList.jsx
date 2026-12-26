import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.jsx';
import CardGrid from '../../components/CardGrid/CardGrid.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import CategoryCard from './CategoryCard.jsx';

const CARD_WIDTH = '200px';

// The categories of one type, in one of four states: loading, error, empty or the cards.
// categories: what useAnswer gives.
export default function CategoryList({ categories, type, onNew, onEdit, onDelete }) {
  const { t } = useTranslation();

  if (categories.loading) return <LoadingState skeleton="cards" count={9} minWidth={CARD_WIDTH} height="122px">{t('categories.loading')}</LoadingState>;
  if (categories.error) return <ErrorState message={categories.error} onRetry={categories.reload} />;

  const visible = categories.data.filter((category) => category.type === type);
  if (visible.length === 0) {
    return (
      <EmptyState icon="categories" title={t(`categories.empty.${type}`)} text={t(`categories.emptyText.${type}`)}>
        <Button needsNetwork icon="plus" onClick={onNew}>
          {t('categories.new')}
        </Button>
      </EmptyState>
    );
  }

  return (
    <CardGrid items={visible} minWidth={CARD_WIDTH}>
      {(category) => <CategoryCard category={category} onEdit={onEdit} onDelete={onDelete} />}
    </CardGrid>
  );
}
