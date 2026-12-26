import Icon from '../../components/Icon.jsx';
import styles from './LabelPill.module.css';

// A small quiet pill beside the category of a transaction. It has no color: green and red stand for income and expenses.
export default function LabelPill({ icon, children }) {
  return (
    <span className={styles.pill}>
      <Icon name={icon} size={12} />
      {children}
    </span>
  );
}
