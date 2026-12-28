import { useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { formatCompact, formatVnd, vndSymbol } from '../../utils/format.ts';
import Chip from '../Chip/Chip.tsx';
import SrOnly from '../SrOnly/SrOnly.tsx';
import styles from './BigAmount.module.css';
import FieldProblem from './FieldProblem.tsx';
import SumKeys from './SumKeys.tsx';
import { useAmountText } from './useAmountText.ts';
import { useField } from './useField.ts';

interface BigAmountProps extends Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'children'> {
  label: string;
  value: string;
  onChange: (digits: string) => void;
  steps?: number[];
  before?: ReactNode;
  children?: ReactNode;
}

// The amount as the largest thing of a sheet, with chips that add to it. value and onChange hold the digits only. It also works out what
// is typed: 45k+30k, 350k/3 (useAmountText.ts).
// steps: what the chips add. before: chips in front of them, such as "All of it". children: a warning, below the chips.
export default function BigAmount({ name, label, value, onChange, steps = [], before, children, disabled, ...rest }: BigAmountProps) {
  const ref = useRef<HTMLInputElement>(null);
  // The keys come with the first visit and stay: when they went with the focus, everything below moved in the middle of a tap
  const [visited, setVisited] = useState(false);
  const { field, control } = useField(name);
  const { text, result, type, accept } = useAmountText(value, onChange);

  function press(sign: string) {
    type(`${text}${sign}`);
    ref.current?.focus(); // the sum is worked out when the box is left
  }

  return (
    <div className={styles.block} data-wrong={field.problem ? '' : undefined} data-visited={visited || undefined}>
      <label className={styles.amount} style={{ '--signs': Math.max(text.length, 1) }}>
        <SrOnly>{label}</SrOnly>
        <input
          ref={ref}
          name={name}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          disabled={disabled}
          value={text}
          onChange={(event) => type(event.target.value)}
          // The first Enter takes the result, the next one sends the form
          onKeyDown={(event) => event.key === 'Enter' && accept() && event.preventDefault()}
          onFocus={() => setVisited(true)}
          onBlur={accept}
          {...control}
          {...rest}
        />
        {result === null && <small aria-hidden="true">{vndSymbol()}</small>}
      </label>
      <p className={styles.result} role="status">
        {result === null ? '' : `= ${formatVnd(result)}`}
      </p>
      {field.problem && <FieldProblem fieldId={field.id}>{field.problem}</FieldProblem>}
      <SumKeys className={styles.keys} onKey={press} />
      <div className={styles.steps}>
        {before}
        {steps.map((step) => (
          <Chip key={step} disabled={disabled} onClick={() => onChange(String(Number(value) + step))}>
            +{formatCompact(step)}
          </Chip>
        ))}
      </div>
      {children}
    </div>
  );
}
