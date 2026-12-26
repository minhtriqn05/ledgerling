import styles from './OptionGroup.module.css';

// Some options of a listbox with the name of their group above them (Select, the command palette).
// headingId: the id of the name, which also names the group for a screen reader.
export default function OptionGroup({ headingId, name, className, children }) {
  return (
    <li role="presentation" className={className}>
      <div id={headingId} className={styles.name}>
        {name}
      </div>
      <ul role="group" aria-labelledby={headingId} className={styles.options}>
        {children}
      </ul>
    </li>
  );
}
