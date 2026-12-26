import styles from './Amount.module.css';

// The amount of one line in a list, with its sign (formatSignedVnd). tone: 'income' or 'expense'.
// vivid: an expense is red. as: the element, a <td> in a table.
export default function Amount({ as: Tag = 'span', tone, vivid = false, className = '', children }) {
  return (
    <Tag className={`${styles.amount} ${vivid ? styles.vivid : ''} ${className}`} data-hue={tone}>
      {children}
    </Tag>
  );
}
