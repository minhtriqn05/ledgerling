import { createElement, type ComponentProps, type JSX } from 'react';
import styles from './SrOnly.module.css';

// Words for screen readers only: what an icon, a color or an empty table heading says to everybody else.
// as: the element, when a <span> is not right (a "legend" for a group of fields).
type Element = keyof JSX.IntrinsicElements;

export default function SrOnly<As extends Element = 'span'>({ as, ...rest }: ComponentProps<As> & { as?: As }) {
  return createElement(as ?? 'span', { className: styles.srOnly, ...rest });
}
