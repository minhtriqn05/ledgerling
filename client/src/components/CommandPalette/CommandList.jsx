import { useTranslation } from 'react-i18next';
import Icon from '../Icon.jsx';
import { groupOptions } from '../Listbox/groupOptions.js';
import OptionGroup from '../Listbox/OptionGroup.jsx';
import ScrollArea from '../ScrollArea/ScrollArea.jsx';
import styles from './CommandList.module.css';

// The rows of the command palette under the names of their groups. active: the index of the highlighted one.
// A row has the id `${id}-${index}`, so the text box can point at it.
export default function CommandList({ id, items, active, onHighlight, onRun }) {
  const { t } = useTranslation();
  return (
    <ScrollArea as="ul" id={id} role="listbox" aria-label={t('commandPalette.results')} className={styles.list}>
      {groupOptions(items).map(({ name, rows }) => (
        <OptionGroup key={name} headingId={`${id}-${name}`} name={t(`commandPalette.groups.${name}`)}>
          {rows.map(({ option: command, index }) => (
            <li
              key={command.id}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              lang={command.lang}
              className={`${styles.option} ${index === active ? styles.active : ''}`}
              onPointerMove={() => index !== active && onHighlight(index)}
              onClick={() => onRun(command)}
            >
              <Icon name={command.icon} size={18} />
              <span className={styles.label}>{command.label}</span>
              {command.detail && <span className={styles.detail}>{command.detail}</span>}
              {command.hint && (
                <span className={styles.detail} aria-hidden="true" lang="en">
                  {command.hint}
                </span>
              )}
              {command.checked && <Icon name="check" size={16} />}
            </li>
          ))}
        </OptionGroup>
      ))}
    </ScrollArea>
  );
}
