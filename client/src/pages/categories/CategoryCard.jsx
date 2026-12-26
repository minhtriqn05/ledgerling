import { useTranslation } from 'react-i18next';
import Card from '../../components/Card/Card.jsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import Icon from '../../components/Icon.jsx';
import IconButton from '../../components/IconButton/IconButton.jsx';
import CardTitle from '../../components/ItemCard/CardTitle.jsx';
import styles from './CategoryCard.module.css';

// One category in the grid. The card gets the category's own color (from the API) as --tone: the light in its corner uses it.
// A debt category says which of the four debt kinds it works as, unless its name is that word already. A system one (Cho vay,
// Đi vay, Thu nợ, Trả nợ) is needed by the debt rules: it can be renamed, so it has the edit button, but no delete button.
export default function CategoryCard({ category, onEdit, onDelete }) {
  const { t } = useTranslation();
  const { name } = category;
  const kind = category.type === 'debt' ? t(`categories.kind.${category.debtKind}`) : name;

  return (
    <Card className={styles.card} lift style={{ '--tone': category.color }} saving={category.saving}>
      <span className={`glow ${styles.light}`} aria-hidden="true" />
      <div className={styles.top}>
        <CategoryMark category={category} size="lg" />
        <span className={styles.actions}>
          <IconButton needsNetwork icon="edit" size={16} label={t('common.editName', { name })} onClick={() => onEdit(category)} />
          {!category.system && (
            <IconButton needsNetwork icon="trash" size={16} label={t('common.deleteName', { name })} danger onClick={() => onDelete(category)} />
          )}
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
