import Icon from '../Icon.jsx';
import styles from './InputBox.module.css';

// The box of one line of text, with an optional icon on the left. children is a small button inside it on the right,
// which gets room of its own. className goes to the frame; any other prop (value, onChange, ref...) to the <input>.
export default function InputBox({ icon, round = false, className = '', children, ...rest }) {
  const input = [styles.input, round && styles.round, children && styles.withButton].filter(Boolean).join(' ');

  return (
    <span className={`${styles.box} ${className}`}>
      {icon && <Icon name={icon} size={18} />}
      <input className={input} {...rest} />
      {children}
    </span>
  );
}
