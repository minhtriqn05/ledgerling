import { useRef } from 'react';
import { useMoreBelow } from './useMoreBelow.js';
import styles from './ScrollArea.module.css';

// A part of a dialog that scrolls by itself. While there is more below, its last line fades out: many screens show no
// scrollbar until somebody scrolls, and a list that is cut off exactly between two lines looks complete.
// as: 'ul' for a list whose rows are not focused themselves (a listbox). The list has to be what scrolls then: around it, a
// box would be a part of the page that scrolls and that no key reaches.
export default function ScrollArea({ as: Box = 'div', className = '', children, ...rest }) {
  const areaRef = useRef(null);
  const endRef = useRef(null);
  const more = useMoreBelow(areaRef, endRef);
  const End = Box === 'ul' ? 'li' : 'span';

  return (
    <Box ref={areaRef} className={`${styles.area} ${more ? styles.more : ''} ${className}`} {...rest}>
      {children}
      <End ref={endRef} className={styles.end} aria-hidden="true" />
    </Box>
  );
}
