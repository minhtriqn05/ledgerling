import IconButton from '../IconButton/IconButton.tsx';
import styles from './PeriodPicker.module.css';

export interface PeriodPickerProps {
  name: string;
  previousLabel: string;
  nextLabel: string;
  isFirst?: boolean;
  isLast?: boolean;
  as?: 'p' | 'h2';
  onStep: (step: number) => void;
}

// The name of a period (a month, a year), as large as the title of a page, between the arrows to the one before it and the one
// after it. onStep gets -1 or 1. isFirst / isLast: there is no period further that way.
// as: 'h2' when it is the title of a part of the page, a paragraph in the head of one.
export default function PeriodPicker({ name, previousLabel, nextLabel, isFirst = false, isLast = false, as: Name = 'p', onStep }: PeriodPickerProps) {
  return (
    <div className={styles.picker}>
      <IconButton icon="chevronLeft" size={26} label={previousLabel} disabled={isFirst} onClick={() => onStep(-1)} />
      <Name className={styles.name} aria-live="polite">
        {name}
      </Name>
      <IconButton icon="chevronRight" size={26} label={nextLabel} disabled={isLast} onClick={() => onStep(1)} />
    </div>
  );
}
