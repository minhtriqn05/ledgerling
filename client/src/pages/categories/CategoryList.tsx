import { useTranslation } from 'react-i18next';
import type { Category } from '../../api/types.ts';
import Button from '../../components/Button/Button.tsx';
import CategoryTiles from '../../components/CategoryTiles/CategoryTiles.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import PageSection from '../../components/PageSection/PageSection.tsx';

interface CategoryListProps {
  type: Category['type'];
  categories: Category[];
  onNew: () => void;
  onEdit: (category: Category) => void;
}

// The categories of one type. One of a debt says what it does with the money: a renamed one, or one of your own,
// says which of the four debt kinds it works as.
export default function CategoryList({ type, categories, onNew, onEdit }: CategoryListProps) {
  const { t } = useTranslation();
  const visible = categories.filter((category) => category.type === type);

  function noteOf({ name, debtKind }: Category) {
    if (!debtKind) return undefined;
    const kind = t(`categories.kind.${debtKind}`);
    return kind === name ? t(`categories.debtNote.${debtKind}`) : t('categories.worksAs', { kind });
  }

  return (
    <PageSection
      title={t(`common.${type}`)}
      text={type === 'debt' && t('categories.debtText')}
      actions={
        <Button needsNetwork size="sm" variant="secondary" icon="plus" aria-label={`${t('common.add')}: ${t(`categories.newOf.${type}`)}`} onClick={onNew}>
          {t('common.add')}
        </Button>
      }
    >
      {visible.length > 0 ? (
        <CategoryTiles categories={visible} size={64} noteOf={noteOf} onPress={onEdit} />
      ) : (
        <EmptyState object="tiles" title={t(`categories.empty.${type}`)} text={t(`categories.emptyText.${type}`)} />
      )}
    </PageSection>
  );
}
