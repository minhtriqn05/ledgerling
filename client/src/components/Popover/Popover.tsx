import {
  useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode, type RefObject,
} from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { EASE_OUT } from '../Motion/ease.ts';
import { useStill } from '../Motion/useStill.ts';
import { useMoreBelow } from '../ScrollArea/useMoreBelow.ts';
import styles from './Popover.module.css';

const BOXES = { div: m.div, ul: m.ul };
const GAP = 6; // between the anchor and the panel
const MARGIN = 8; // the panel keeps this distance from the edges of the window

interface Size {
  width: number;
  height: number;
}

// Where the panel goes: under the anchor, or above it when there is more room there. It begins where the anchor begins, or
// ends where it ends when the window has no room for that.
// anchor: the anchor's getBoundingClientRect(); size: { width, height } of the panel's content.
function placePanel(anchor: DOMRect, size: Size, viewport: Size, matchWidth: boolean) {
  const below = viewport.height - anchor.bottom - GAP - MARGIN;
  const above = anchor.top - GAP - MARGIN;
  const up = size.height > below && above > below;
  const width = matchWidth ? Math.max(size.width, anchor.width) : size.width;
  const farthest = viewport.width - width - MARGIN;
  const left = Math.max(MARGIN, Math.min(anchor.left > farthest ? anchor.right - width : anchor.left, farthest));
  const maxHeight = up ? above : below;
  const top = up ? anchor.top - GAP - Math.min(size.height, maxHeight) : anchor.bottom + GAP;
  return { top, left, minWidth: matchWidth ? anchor.width : undefined, maxHeight, up };
}

// Opens the panel and keeps it next to its anchor. Gives its place, null until the panel was measured.
function usePlace(panelRef: RefObject<HTMLElement | null>, anchorRef: RefObject<HTMLElement | null>, matchWidth: boolean) {
  const [place, setPlace] = useState<ReturnType<typeof placePanel> | null>(null);

  useLayoutEffect(() => {
    const panel = panelRef.current!; // the effect runs once the panel is in the page
    // jsdom has no popovers; StrictMode runs this twice, and showPopover() on an open popover throws
    if (panel.showPopover && !panel.matches(':popover-open')) panel.showPopover();

    function update() {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const size = { width: panel.offsetWidth, height: panel.scrollHeight };
      // Without the scrollbar of the page: a panel does not lie over it
      const viewport = { width: document.documentElement.clientWidth, height: window.innerHeight };
      const next = placePanel(anchor.getBoundingClientRect(), size, viewport, matchWidth);
      // At once, not with the next render: a list scrolls to its chosen option between the two
      panel.style.maxHeight = `${next.maxHeight}px`;
      setPlace(next);
    }

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true); // true: also when a scrolling parent moves
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [panelRef, anchorRef, matchWidth]);

  return place;
}

interface PanelProps extends Pick<HTMLAttributes<HTMLElement>, 'id' | 'role' | 'aria-label' | 'aria-labelledby' | 'onMouseDown'> {
  as?: 'div' | 'ul';
  anchorRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  matchWidth?: boolean;
  className?: string;
  children: ReactNode;
}

// A floating panel next to an element (the menu of a Select, the calendar of a DatePicker).
// It is a popover, which the browser draws in the "top layer": above an open <dialog> and never cut off by a
// scrolling parent. It follows its anchor when the page scrolls and closes on a click outside both of them.
// matchWidth: the panel is at least as wide as its anchor. as: 'ul' when the panel is the list itself (see ScrollArea).
export default function Popover({ open, ...rest }: PanelProps & { open: boolean }) {
  return <AnimatePresence>{open && <Panel {...rest} />}</AnimatePresence>;
}

function Panel({ as = 'div', anchorRef, onClose, matchWidth = false, className = '', children, ...rest }: PanelProps) {
  // Typed as the div: a ul takes the same props here
  const Box = BOXES[as] as typeof m.div;
  const End = as === 'ul' ? 'li' : 'span';
  const ref = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLLIElement & HTMLSpanElement>(null); // the mark is one of the two
  const more = useMoreBelow(ref, endRef);
  const place = usePlace(ref, anchorRef, matchWidth);
  const still = useStill();
  // The newest onClose, without adding the listener below again on every render
  const close = useEffectEvent(onClose);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (ref.current?.contains(event.target as Node) || anchorRef.current?.contains(event.target as Node)) return;
      close();
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [anchorRef]);

  return (
    <Box
      ref={ref}
      popover="manual"
      className={`${styles.panel} ${className}`}
      data-placement={place?.up ? 'top' : 'bottom'}
      data-more={more || undefined}
      style={{
        top: place?.top,
        left: place?.left,
        minWidth: place?.minWidth,
        maxHeight: place?.maxHeight,
        transformOrigin: place?.up ? 'bottom center' : 'top center',
      }}
      initial={still ? false : { opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12, ease: EASE_OUT } }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
      {...rest}
    >
      {children}
      <End ref={endRef} className={styles.end} aria-hidden="true" />
    </Box>
  );
}
