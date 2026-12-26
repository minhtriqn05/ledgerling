import { useTranslation } from 'react-i18next';
import type { Category } from '../../api/types.ts';
import type { useAnswer } from '../../data/useAnswer.ts';
import Button from '../../components/Button/Button.tsx';
import CardGrid from '../../components/CardGrid/CardGrid.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import CategoryCard from './CategoryCard.tsx';

const CARD_WIDTH = '200px';

interface CategoryListProps {
  categories: ReturnType<typeof useAnswer<Category[]>>;
  type: Category['type'];
  onNew: () => void;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
}

// The categories of one type, in one of four states: loading, error, empty or the cards.
// categories: what useAnswer gives.
export default function CategoryList({ categories, type, onNew, onEdit, onDelete }: CategoryListProps) {
  const { t } = useTranslation();

  if (categories.loading) return <LoadingState skeleton="cards" count={9} minWidth={CARD_WIDTH} height="122px">{t('categories.loading')}</LoadingState>;
  if (categories.error) return <ErrorState message={categories.error} onRetry={categories.reload} />;

  // Neither loading nor failed: the categories are there
  const visible = categories.data!.filter((category) => category.type === type);
  if (visible.length === 0) {
    return (
      <EmptyState title={t(`categories.empty.${type}`)} text={t(`categories.emptyText.${type}`)}>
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
