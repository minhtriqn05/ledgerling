import type { ReactNode } from 'react';
import ScrollArea from '../ScrollArea/ScrollArea.tsx';
import styles from './Modal.module.css';

// What a dialog shows between its title and its buttons. When the window is too low for all of it, only this part scrolls.
export default function ModalBody({ children }: { children: ReactNode }) {
  return (
    <ScrollArea className={styles.body}>
      <div className={styles.content}>{children}</div>
    </ScrollArea>
  );
}
