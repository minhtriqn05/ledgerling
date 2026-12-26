import { useState } from 'react';
import * as m from 'motion/react-m';
import { EASE_OUT } from './ease.js';
import { useStill } from './useStill.js';

const MOVING = { div: m.div, li: m.li };

// One item of a list that appears shortly after the one before it (a stagger).
//   <Reveal as="li" index={i}>...</Reveal>   as: the HTML element to render ('div' or 'li'), index: its place in the list.
// The delay stops growing after a few items, so a long list never makes anyone wait: 180ms + 220ms is the most.
// onScroll: it waits until it scrolls into view (the sections of the landing page), and it only happens once.
// Where nothing moves (useStill.js) it is a plain element, and it stays one: what is on the screen does not appear again.
// Only for a public page: in the app nobody waits for what is there already.
const STEP = 0.03;
const MAX_DELAY = 0.18;
const HIDDEN = { opacity: 0, y: 8 };
const SHOWN = { opacity: 1, y: 0 };

export default function Reveal({ as = 'div', index = 0, onScroll = false, children, ...rest }) {
  const [plain] = useState(useStill());

  if (plain) {
    const Tag = as;
    return <Tag {...rest}>{children}</Tag>;
  }

  const MotionTag = MOVING[as];
  const trigger = onScroll ? { whileInView: SHOWN, viewport: { once: true, margin: '-60px' } } : { animate: SHOWN };
  return (
    <MotionTag
      initial={onScroll ? { opacity: 0, y: 24 } : HIDDEN}
      {...trigger}
      transition={{ duration: onScroll ? 0.5 : 0.22, delay: Math.min(index * STEP, MAX_DELAY), ease: EASE_OUT }}
      {...rest}
    >
      {children}
    </MotionTag>
  );
}
