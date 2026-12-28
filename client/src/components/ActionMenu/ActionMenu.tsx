import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import Popover from '../Popover/Popover.tsx';
import { menuItems, menuKeys } from './menuKeys.ts';
import styles from './ActionMenu.module.css';

// Where a menu opens: under a button, or at the point of a right click
export type MenuPlace = Pick<HTMLElement, 'getBoundingClientRect' | 'contains'>;
export const atPoint = (x: number, y: number): MenuPlace => ({
  getBoundingClientRect: () => new DOMRect(x, y, 0, 0),
  contains: () => false,
});

interface ActionMenuProps {
  place: MenuPlace | null; // null: closed
  label: string;
  onClose: () => void;
  children: ReactNode; // MenuItem ...
}

// A list of things to do with something, such as a row of a list. The focus moves in, and goes back to where it was.
export default function ActionMenu({ place, label, onClose, children }: ActionMenuProps) {
  // Not set in an effect: the panel measures where its anchor is before an effect of this component runs
  const anchorRef = { current: place };

  return (
    // The panel only asks its anchor where it is and what is in it
    <Popover anchorRef={anchorRef as RefObject<HTMLElement | null>} open={place !== null} onClose={onClose} className={styles.panel}>
      <Menu label={label} onClose={onClose}>
        {children}
      </Menu>
    </Popover>
  );
}

function Menu({ label, onClose, children }: Omit<ActionMenuProps, 'place'>) {
  const ref = useRef<HTMLDivElement>(null);
  const cameFrom = useRef<Element>(null);

  useEffect(() => {
    cameFrom.current = document.activeElement;
    menuItems(ref.current)[0]?.focus({ preventScroll: true });
  }, []);

  function goBack() {
    onClose();
    (cameFrom.current as HTMLElement | null)?.focus?.({ preventScroll: true });
  }

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      className={styles.menu}
      onKeyDown={(event) => menuKeys(event, ref.current, onClose, goBack)}
      // The focus is back in the page before the chosen action runs: a dialog that it opens returns there when it closes
      onClickCapture={(event) => (event.target as Element).closest('[role^="menuitem"]') && goBack()}
      onContextMenu={(event) => event.preventDefault()}
    >
      {children}
    </div>
  );
}
