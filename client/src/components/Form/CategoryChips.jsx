import CategoryMark from '../CategoryMark/CategoryMark.jsx';
import Icon from '../Icon.jsx';
import styles from './Form.module.css';

// One row of category chips, of which one can be chosen. The chosen one shows a check in the place of its icon.
export default function CategoryChips({ categories, selectedId, onSelect, disabled }) {
  return (
    <div className={styles.chips}>
      {categories.map((category) => {
        const selected = category._id === selectedId;
        return (
          <button
            key={category._id}
            type="button"
            className={selected ? `${styles.chip} ${styles.chipSelected}` : styles.chip}
            style={{ '--tone': category.color }}
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onSelect(category._id)}
          >
            {selected ? <Icon name="check" size={14} /> : <CategoryMark category={category} />}
            <span className={styles.chipName}>{category.name}</span>
          </button>
        );
      })}
    </div>
  );
}
