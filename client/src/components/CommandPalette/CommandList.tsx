import { useTranslation } from 'react-i18next';
import CategoryMark from '../CategoryMark/CategoryMark.tsx';
import { objectPicture } from '../GlassObject/objects.ts';
import Icon from '../Icon.tsx';
import { groupOptions } from '../Listbox/groupOptions.ts';
import OptionGroup from '../Listbox/OptionGroup.tsx';
import ScrollArea from '../ScrollArea/ScrollArea.tsx';
import type { PaletteCommand } from './paletteCommand.ts';
import styles from './CommandList.module.css';

const PICTURE = 40;

function CommandText({ command }: { command: PaletteCommand }) {
  const { object, category, label, lang, detail, amount, incoming, checked } = command;
  return (
    <>
      {category && <CategoryMark category={category} size={PICTURE} />}
      {object && <img src={objectPicture(object)} width={PICTURE} height={PICTURE} alt="" />}
      <span className={styles.words}>
        <b lang={lang}>{label}</b>
        {detail && <small>{detail}</small>}
      </span>
      {amount && (
        <span className={styles.amount} data-incoming={incoming || undefined}>
          {amount}
        </span>
      )}
      {!amount && (!lang || checked) && <Icon name={checked ? 'check' : 'chevronRight'} size={18} />}
    </>
  );
}

interface CommandListProps {
  id: string;
  items: PaletteCommand[];
  active: number;
  onHighlight: (index: number) => void;
  onRun: (command: PaletteCommand) => void;
}

// What the search has found, under the names of the groups. active: the index of the highlighted row.
// A row has the id `${id}-${index}`, so the text box can point at it.
export default function CommandList({ id, items, active, onHighlight, onRun }: CommandListProps) {
  const { t } = useTranslation();
  return (
    <ScrollArea as="ul" id={id} role="listbox" aria-label={t('commandPalette.results')} className={styles.list}>
      {groupOptions(items).map(({ name, rows }) => (
        <OptionGroup key={name} className={styles.group} headingId={`${id}-${name}`} name={t(`commandPalette.groups.${name}`)}>
          {rows.map(({ option: command, index }) => (
            <li
              key={command.id}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              className={styles.option}
              onPointerMove={() => index !== active && onHighlight(index)}
              onClick={() => onRun(command)}
            >
              <CommandText command={command} />
            </li>
          ))}
        </OptionGroup>
      ))}
    </ScrollArea>
  );
}
