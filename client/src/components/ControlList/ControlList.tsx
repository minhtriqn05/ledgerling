import type { ReactNode } from 'react';
import styles from './ControlList.module.css';

// Lines that each change one thing: what it is called and what it does on the left, the control on the right.
//   <ControlList><ControlRow name="Language"><Select … /></ControlRow></ControlList>
export default function ControlList({ children }: { children: ReactNode }) {
  return <ul className={styles.list}>{children}</ul>;
}

interface ControlRowProps {
  name?: ReactNode;
  text?: ReactNode;
  nameId?: string; // for the aria-labelledby of the control
  wide?: 'field' | 'choice'; // the control takes more room than a button: a choice has a line of its own on a phone
  children?: ReactNode;
}

export function ControlRow({ name, text, nameId, wide, children }: ControlRowProps) {
  return (
    <li className={styles.row} data-wide={wide}>
      {name && (
        <div className={styles.words}>
          <b id={nameId}>{name}</b>
          {text && <small>{text}</small>}
        </div>
      )}
      {children}
    </li>
  );
}
