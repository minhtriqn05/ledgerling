import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import styles from './InlineEdit.module.css';

interface InlineEditProps {
  start: string;
  onSave: (value: string) => void;
  onClose: () => void;
  // The box itself: it gets the value and what changes it
  children: (value: string, change: (value: string) => void) => ReactNode;
}

// A value that is changed where it stands. Enter and leaving the box keep it, Escape leaves it as it was.
export default function InlineEdit({ start, onSave, onClose, children }: InlineEditProps) {
  const [value, setValue] = useState(start);
  const closed = useRef(false);

  // Leaving the box also happens because Enter or Escape took it away
  function finish(keep: boolean) {
    if (closed.current) return;
    closed.current = true;
    onClose();
    if (keep && value !== start) onSave(value);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    finish(true);
  }

  return (
    <form
      className={styles.edit}
      onSubmit={handleSubmit}
      onKeyDown={(event) => event.key === 'Escape' && finish(false)}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && finish(true)}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      {children(value, setValue)}
    </form>
  );
}
