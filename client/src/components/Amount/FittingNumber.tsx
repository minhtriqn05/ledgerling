import type { ComponentProps } from 'react';
import { WaitingText } from '../Skeleton/Skeleton.tsx';
import styles from './FittingNumber.module.css';

// The number of a card or of a pane in the hero, on one line. One with many digits gets smaller instead of leaving its box,
// which has container-type: inline-size. value: the finished text, undefined while it is on its way: its place is kept.
// Any other prop (className, data-testid...) goes to the <strong>.
export default function FittingNumber({ value, className = '', ...rest }: Omit<ComponentProps<'strong'>, 'children'> & { value?: string }) {
  return (
    <strong className={`${styles.number} ${className}`} style={{ '--length': value?.length }} {...rest}>
      {value ?? <WaitingText />}
    </strong>
  );
}
