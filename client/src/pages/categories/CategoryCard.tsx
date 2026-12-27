import { useTranslation } from 'react-i18next';
import type { Category } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';
import Card from '../../components/Card/Card.tsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import Icon from '../../components/Icon.tsx';
import CardTools from '../../components/ItemCard/CardTools.tsx';
import CardTitle from '../../components/ItemCard/CardTitle.tsx';
import styles from './CategoryCard.module.css';

interface CategoryCardProps {
  category: Shown<Category>;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
}

// One category in the grid. The card gets the category's own color (from the API) as --tone: the light in its corner uses it.
// A debt category says which of the four debt kinds it works as, unless its name is that word already. A system one (Cho vay,
// Đi vay, Thu nợ, Trả nợ) is needed by the debt rules: it can be renamed, so it has the edit button, but no delete button.
export default function CategoryCard({ category, onEdit, onDelete }: CategoryCardProps) {
  const { t } = useTranslation();
  const { name } = category;
  const kind = category.type === 'debt' ? t(`categories.kind.${category.debtKind}`) : name;

  return (
    <Card data-tools className={styles.card} lift style={{ '--tone': category.color }} saving={category.saving}>
      <span className={`glow ${styles.light}`} aria-hidden="true" />
      <div className={styles.top}>
        <CategoryMark category={category} size="lg" />
        <span className={styles.actions}>
          <CardTools
            name={name}
            size={16}
            tools={[
              { icon: 'edit', text: t('common.edit'), label: t('common.editName', { name }), needsNetwork: true, onClick: () => onEdit(category) },
              !category.system && { icon: 'trash', text: t('common.delete'), label: t('common.deleteName', { name }), danger: true, needsNetwork: true, onClick: () => onDelete(category) },
            ]}
          />
        </span>
      </div>
      <CardTitle>{name}</CardTitle>
      {kind !== name && <p className={styles.kind}>{t('categories.worksAs', { kind })}</p>}
      {category.system && (
        <p className={styles.system} title={t('categories.systemHint')}>
          <Icon name="lock" size={12} />
          {t('categories.system')}
        </p>
      )}
    </Card>
  );
}
