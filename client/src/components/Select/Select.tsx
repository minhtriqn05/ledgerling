import { useId, useRef, type ComponentProps, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useOptionInView } from '../Listbox/useOptionInView.ts';
import PickerButton from '../Popover/PickerButton.tsx';
import OptionList, { type FlatOption, type SelectOption } from './OptionList.tsx';
import { useOptionPicker } from './useOptionPicker.ts';
import styles from './Select.module.css';

type SelectItem<Value extends string> = SelectOption<Value> | { group: string; options: SelectOption<Value>[] };

// options: [{ value, label, lang? }] or groups [{ group: 'Expense', options: [...] }] (both can be mixed).
// Returns the options in one list, each with its group name ('' when it has none).
export function flattenOptions<Value extends string>(options: SelectItem<Value>[]) {
  return options.flatMap((item): FlatOption<Value>[] =>
    item.options ? item.options.map((option) => ({ ...option, group: item.group })) : [{ ...item, group: '' }]
  );
}

// The next option whose label starts with what was typed, searching from the one after `from`.
export function findByText(flat: { label: string }[], text: string, from: number) {
  const wanted = text.toLocaleLowerCase();
  for (let step = 1; step <= flat.length; step += 1) {
    const index = (((from + step) % flat.length) + flat.length) % flat.length;
    if (String(flat[index]!.label).toLocaleLowerCase().startsWith(wanted)) return index;
  }
  return -1;
}

export interface SelectProps<Value extends string> extends Omit<ComponentProps<'button'>, 'value' | 'onChange' | 'children'> {
  value: Value | undefined;
  onChange: (value: Value) => void;
  options: SelectItem<Value>[];
  label?: string;
  icon?: ReactNode;
  variant?: 'field' | 'pill';
  showChevron?: boolean;
}

// A drop-down list drawn by Ledgerling instead of the browser's <select>.
// The button is a "combobox": the keyboard focus stays on it while the arrow keys move a highlight through the
// list (aria-activedescendant). Enter or Space picks, Escape closes, typing a letter jumps to an option.
// The label comes from a <label htmlFor={id}> next to it, or from the `label` prop (aria-label).
// variant: 'field' (like a text input) or 'pill' (rounded, e.g. the language switcher).
// An option can have a `short` text for the closed button and a `hint` on its right in the list (the language codes).
// The option with the value '' asks to choose one, so its text is as quiet as a placeholder.
// showChevron: false leaves the arrow out of the button. Any other prop goes to the button.
export default function Select<Value extends string>({
  id,
  value,
  onChange,
  options,
  label,
  icon = null,
  variant = 'field',
  showChevron = true,
  disabled = false,
  className = '',
  ...rest
}: SelectProps<Value>) {
  const ownId = useId();
  const triggerId = id ?? ownId;
  const listId = `${triggerId}-list`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const flat = flattenOptions(options);
  const selectedIndex = flat.findIndex((option) => option.value === value);
  const selected = flat[selectedIndex];

  function change(index: number) {
    const next = flat[index];
    if (next && next.value !== value) onChange(next.value);
  }

  const picker = useOptionPicker({
    count: flat.length,
    selectedIndex,
    find: (text, from) => findByText(flat, text, from),
    onChoose: change,
  });
  const activeId = picker.open && picker.active >= 0 ? `${listId}-${picker.active}` : undefined;
  useOptionInView(activeId);

  return (
    <div className={`${styles.select} ${variant === 'pill' ? styles.pill : ''} ${className}`}>
      <PickerButton
        ref={triggerRef}
        id={triggerId}
        role="combobox"
        className={styles.trigger}
        aria-label={label}
        aria-haspopup="listbox"
        aria-controls={picker.open ? listId : undefined}
        aria-activedescendant={activeId}
        open={picker.open}
        value={value}
        disabled={disabled}
        {...picker.buttonEvents}
        {...rest}
      >
        {icon}
        <span className={value === '' ? styles.placeholder : undefined} lang={selected?.short ? undefined : selected?.lang}>
          {selected?.short ?? selected?.label}
        </span>
        {showChevron && <ChevronDown size={16} className={styles.chevron} aria-hidden="true" />}
      </PickerButton>
      <OptionList anchorRef={triggerRef} id={listId} labelledBy={triggerId} options={flat} selectedIndex={selectedIndex} picker={picker} />
    </div>
  );
}
