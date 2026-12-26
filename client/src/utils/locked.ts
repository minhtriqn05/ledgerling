import type { SyntheticEvent } from 'react';

// A click that must do nothing (Enter and Space on a button arrive as clicks too)
function swallow(event: SyntheticEvent) {
  event.preventDefault();
  event.stopPropagation();
}

// For the element of a row or a card. While it is being saved (data/patch.ts) nothing in it can be pressed, but its buttons
// keep the focus: the pencil has just got it back from the form that closed. `inert` or `disabled` would send the focus to the
// top of the page. data-saving: it turns paler when that takes long (styles/global.css).
//   <li className={styles.row} {...lockedWhile(rule.saving)}>
export const lockedWhile = (saving?: boolean) => (saving ? { 'aria-busy': true, 'data-saving': true, onClickCapture: swallow } : {});
