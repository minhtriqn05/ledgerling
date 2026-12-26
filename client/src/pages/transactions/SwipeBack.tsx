import Icon from '../../components/Icon.tsx';
import type { Swipe } from './useRowGestures.ts';
import styles from './SwipeBack.module.css';

// What shows behind a row that a finger pulls aside: what happens when it lets go. The same things have buttons in the
// details, so a screen reader hears nothing here.
export default function SwipeBack({ side }: { side: Swipe }) {
  return (
    <span className={`${styles.back} ${styles[side]}`} aria-hidden="true">
      <Icon name={side === 'left' ? 'trash' : 'edit'} size={22} />
    </span>
  );
}
