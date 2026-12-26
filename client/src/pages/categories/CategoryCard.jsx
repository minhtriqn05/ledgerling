import { useTranslation } from 'react-i18next';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import Icon from '../../components/Icon.jsx';
import IconButton from '../../components/IconButton/IconButton.jsx';
import CardTitle from '../../components/ItemCard/CardTitle.jsx';
import DeletableCard from '../../components/ItemCard/DeletableCard.jsx';
import styles from './CategoryCard.module.css';

// One category in the grid. The card gets the category's own color (from the API) as --tone: the light in its corner uses it.
// A debt category says which of the four debt kinds it works as. A system one (Cho vay, Đi vay, Thu nợ, Trả nợ) is needed
// by the debt rules: it can be renamed, so it has the edit button, but no delete button.
export default function CategoryCard({ category, onEdit, onDelete }) {
  const { t } = useTranslation();
  const { name } = category;

  return (
    <DeletableCard
      className={styles.card}
      style={{ '--tone': category.color }}
      question={t('categories.deleteQuestion', { name })}
      text={t('common.cannotUndo')}
      onDelete={() => onDelete(category)}
    >
      {(askDelete) => (
        <>
          <div className={styles.top}>
            <CategoryMark category={category} size="lg" />
            <span className={styles.actions}>
              <IconButton needsNetwork icon="edit" size={16} label={t('common.editName', { name })} onClick={() => onEdit(category)} />
              {!category.system && (
                <IconButton needsNetwork icon="trash" size={16} label={t('common.deleteName', { name })} danger onClick={askDelete} />
              )}
            </span>
          </div>
          <CardTitle>{name}</CardTitle>
          {category.type === 'debt' && (
            <p className={styles.kind}>{t('categories.worksAs', { kind: t(`categories.kind.${category.debtKind}`) })}</p>
          )}
          {category.system && (
            <p className={styles.system} title={t('categories.systemHint')}>
              <Icon name="lock" size={12} />
              {t('categories.system')}
            </p>
          )}
        </>
      )}
    </DeletableCard>
  );
}
