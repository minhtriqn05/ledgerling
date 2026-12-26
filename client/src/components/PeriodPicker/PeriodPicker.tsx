import IconButton from '../IconButton/IconButton.tsx';
import styles from './PeriodPicker.module.css';

interface PeriodPickerProps {
  name: string;
  previousLabel: string;
  nextLabel: string;
  isFirst?: boolean;
  isLast?: boolean;
  onStep: (step: number) => void;
}

// A pill with the name of a period (a month, a year) between the arrows to the one before it and the one after it.
// onStep gets -1 or 1. isFirst / isLast: there is no period further that way.
export default function PeriodPicker({ name, previousLabel, nextLabel, isFirst = false, isLast = false, onStep }: PeriodPickerProps) {
  return (
    <div className={styles.picker}>
      <IconButton icon="chevronLeft" label={previousLabel} disabled={isFirst} onClick={() => onStep(-1)} />
      <span aria-live="polite">{name}</span>
      <IconButton icon="chevronRight" label={nextLabel} disabled={isLast} onClick={() => onStep(1)} />
    </div>
  );
}
