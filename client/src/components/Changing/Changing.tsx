import type { ComponentProps } from 'react';
import styles from './Changing.module.css';

// Around what answers the question before (another month, the page before of a list) while the new answer is on its way:
// it stays where it is, dimmed. busy: the changing of useAnswer (data/useAnswer.ts).
export default function Changing({ busy, className = '', ...rest }: ComponentProps<'div'> & { busy: boolean }) {
  return <div className={`${className} ${busy ? styles.old : ''}`} aria-busy={busy} {...rest} />;
}
