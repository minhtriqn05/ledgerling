import type { RefObject } from 'react';
import Icon from '../Icon.tsx';
import { groupOptions } from '../Listbox/groupOptions.ts';
import OptionGroup from '../Listbox/OptionGroup.tsx';
import Popover from '../Popover/Popover.tsx';
import type { useOptionPicker } from './useOptionPicker.ts';
import styles from './OptionList.module.css';

export interface SelectOption<Value extends string = string> {
  value: Value;
  label: string;
  lang?: string;
  short?: string;
  hint?: string;
  options?: never; // only a group has them, which is how the two are told apart
}
// An option with the name of its group, '' when it has none
export type FlatOption<Value extends string = string> = SelectOption<Value> & { group: string };

interface OptionProps {
  id: string;
  option: FlatOption;
  isSelected: boolean;
  isActive: boolean;
  onHighlight: () => void;
  onChoose: () => void;
}

function Option({ id, option, isSelected, isActive, onHighlight, onChoose }: OptionProps) {
  return (
    <li
      id={id}
      role="option"
      aria-selected={isSelected}
      lang={option.lang}
      className={`${styles.option} ${isActive ? styles.active : ''} ${isSelected ? styles.selected : ''}`}
      onPointerMove={() => !isActive && onHighlight()}
      onClick={onChoose}
    >
      <span className={styles.label}>{option.label}</span>
      {/* Only for the eye: the name of the option is its label */}
      {option.hint && (
        <span className={styles.hint} aria-hidden="true" lang="en">
          {option.hint}
        </span>
      )}
      {isSelected && (
        <span className={styles.check}>
          <Icon name="check" size={16} />
        </span>
      )}
      {/* The codes on the right stand under each other: the row with the check mark is no exception */}
      {!isSelected && option.hint && <span className={styles.noCheck} aria-hidden="true" />}
    </li>
  );
}

interface OptionListProps {
  anchorRef: RefObject<HTMLElement | null>;
  id: string;
  labelledBy: string;
  options: FlatOption[];
  selectedIndex: number;
  picker: ReturnType<typeof useOptionPicker>;
}

// The list of a Select, under its button. The highlighted option lies on a soft pill, and the chosen one gets a check mark.
// options: the flat list; picker: the state from useOptionPicker().
export default function OptionList({ anchorRef, id, labelledBy, options, selectedIndex, picker }: OptionListProps) {
  const { open, active, setActive, choose, close } = picker;

  const drawOption = ({ option, index }: { option: FlatOption; index: number }) => (
    <Option
      key={String(option.value)}
      id={`${id}-${index}`}
      option={option}
      isSelected={index === selectedIndex}
      isActive={index === active}
      onHighlight={() => setActive(index)}
      onChoose={() => choose(index)}
    />
  );

  // onMouseDown: a click in the list must not move the focus away from the button (that closes the list)
  return (
    <Popover
      as="ul"
      id={id}
      role="listbox"
      aria-labelledby={labelledBy}
      anchorRef={anchorRef}
      open={open}
      onClose={close}
      matchWidth
      className={styles.list}
      onMouseDown={(event) => event.preventDefault()}
    >
      {groupOptions(options).map((group, groupIndex) => {
        const rows = group.rows.map(drawOption);
        if (!group.name) return rows;
        return (
          <OptionGroup key={`group-${groupIndex}`} headingId={`${id}-group-${groupIndex}`} name={group.name} className={styles.group}>
            {rows}
          </OptionGroup>
        );
      })}
    </Popover>
  );
}
