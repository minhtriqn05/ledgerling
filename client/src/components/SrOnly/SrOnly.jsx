import styles from './SrOnly.module.css';

// Words for screen readers only: what an icon, a color or an empty table heading says to everybody else.
// as: the element, when a <span> is not right (a "legend" for a group of fields).
export default function SrOnly({ as: Tag = 'span', ...rest }) {
  return <Tag className={styles.srOnly} {...rest} />;
}
