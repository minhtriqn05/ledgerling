import { LayoutGroup, motion } from 'motion/react';
import { Check } from 'lucide-react';
import { groupOptions } from '../Listbox/groupOptions.js';
import OptionGroup from '../Listbox/OptionGroup.jsx';
import { EASE_OUT } from '../Motion/ease.js';
import Popover from '../Popover/Popover.jsx';
import styles from './OptionList.module.css';

function Option({ id, option, isSelected, isActive, onHighlight, onChoose }) {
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
      {isActive && <motion.span layoutId="highlight" className={styles.highlight} transition={{ duration: 0.16, ease: EASE_OUT }} />}
      <span className={styles.label}>{option.label}</span>
      {/* Only for the eye: the name of the option is its label */}
      {option.hint && (
        <span className={styles.hint} aria-hidden="true" lang="en">
          {option.hint}
        </span>
      )}
      {isSelected && (
        <motion.span
          className={styles.check}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
        >
          <Check size={16} aria-hidden="true" />
        </motion.span>
      )}
    </li>
  );
}

// The list of a Select, under its button. A soft pill slides behind the highlighted option, and the chosen one gets a
// check mark. options: the flat list; picker: the state from useOptionPicker().
export default function OptionList({ anchorRef, id, labelledBy, options, selectedIndex, picker }) {
  const { open, active, setActive, choose, close } = picker;

  const drawOption = ({ option, index }) => (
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
      anchorRef={anchorRef}
      open={open}
      onClose={close}
      matchWidth
      className={styles.panel}
      onMouseDown={(event) => event.preventDefault()}
    >
      <LayoutGroup id={id}>
        <ul id={id} role="listbox" className={styles.list} aria-labelledby={labelledBy}>
          {groupOptions(options).map((group, groupIndex) => {
            const rows = group.rows.map(drawOption);
            if (!group.name) return rows;
            return (
              <OptionGroup key={`group-${groupIndex}`} headingId={`${id}-group-${groupIndex}`} name={group.name} className={styles.group}>
                {rows}
              </OptionGroup>
            );
          })}
        </ul>
      </LayoutGroup>
    </Popover>
  );
}
