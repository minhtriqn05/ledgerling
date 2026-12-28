import { useId, useState, type ComponentProps, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import EmptyState from '../EmptyState/EmptyState.tsx';
import type { EntryOptions } from '../Entry/useEntry.ts';
import { useOptionInView } from '../Listbox/useOptionInView.ts';
import Modal from '../Modal/Modal.tsx';
import SrOnly from '../SrOnly/SrOnly.tsx';
import InputBox from '../TextField/InputBox.tsx';
import CommandList from './CommandList.tsx';
import type { PaletteCommand } from './paletteCommand.ts';
import { useCommands } from './useCommands.ts';
import styles from './CommandPalette.module.css';

// The focus stays in this text box while the arrows move a highlight through the list (aria-activedescendant)
function SearchBox({ listId, activeId, ...rest }: ComponentProps<'input'> & { listId: string; activeId?: string }) {
  return (
    <InputBox
      icon="search"
      round
      className={styles.search}
      type="text"
      role="combobox"
      name="command-search"
      autoComplete="off"
      spellCheck={false}
      aria-label={rest.placeholder}
      aria-expanded="true"
      aria-controls={listId}
      aria-autocomplete="list"
      aria-activedescendant={activeId}
      data-autofocus
      data-testid="command-input"
      {...rest}
    />
  );
}

// Ctrl+K (Cmd+K on a Mac), "/" or the glass in the menu: type to jump to a page, a category, a wallet or a person, find a transaction, run a
// command, add a transaction ("coffee 35k") or work something out ("350000/3").
// "Change language" turns the list into the languages; Escape goes back from there, or closes.
// onEntry(options) opens the entry sheet, onDetails(transaction) the one that shows a transaction.
interface CommandPaletteProps {
  onClose: () => void;
  onEntry: (options: EntryOptions) => void;
  onDetails: (transaction: Transaction) => void;
}

function Status({ search: { loading, failed }, empty }: Pick<ReturnType<typeof useCommands>, 'search'> & { empty: boolean }) {
  const { t } = useTranslation();
  return (
    <div className={styles.status} role="status">
      {loading && <p>{t('commandPalette.searching')}</p>}
      {failed && <p>{t('commandPalette.searchFailed')}</p>}
      {!loading && !failed && empty && (
        <EmptyState object="search" titleAs="h3" title={t('commandPalette.noResults')} text={t('commandPalette.tryAnother')} />
      )}
    </div>
  );
}

// The row an arrow key leads to: after the last one comes the first
function rowAfter(key: string, active: number, last: number) {
  if (key === 'ArrowDown') return active >= last ? 0 : active + 1;
  if (key === 'ArrowUp') return active <= 0 ? last : active - 1;
  return null;
}

export default function CommandPalette({ onClose, onEntry, onDetails }: CommandPaletteProps) {
  const { t } = useTranslation();
  const listId = useId();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'all' | 'language'>('all');
  const [active, setActive] = useState(0);
  const { items, search } = useCommands({ mode, query, onEntry, onDetails, onChangeLanguage: () => showMode('language') });
  const safeActive = Math.min(active, Math.max(items.length - 1, 0));
  const activeId = `${listId}-${safeActive}`;
  useOptionInView(activeId);

  function changeQuery(next: string) {
    setQuery(next);
    setActive(0);
  }

  function showMode(next: 'all' | 'language') {
    setMode(next);
    changeQuery('');
  }

  function runCommand({ run, keepOpen }: PaletteCommand) {
    if (!keepOpen) onClose();
    run();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // The keys of an input method (Japanese, Korean, Chinese) choose a word, they do not run a command
    if (event.nativeEvent.isComposing) return;
    const next = rowAfter(event.key, safeActive, items.length - 1);
    if (next !== null) {
      event.preventDefault();
      setActive(next);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (items[safeActive]) runCommand(items[safeActive]);
    } else if (event.key === 'Escape' && mode === 'language') {
      // preventDefault keeps the dialog open: only the list of languages closes
      event.preventDefault();
      showMode('all');
    }
  }

  const box = (
    <SearchBox
      listId={listId}
      activeId={items.length > 0 ? activeId : undefined}
      placeholder={mode === 'language' ? t('commandPalette.searchLanguage') : t('commandPalette.placeholder')}
      value={query}
      onChange={(event) => changeQuery(event.target.value)}
      onKeyDown={handleKeyDown}
    />
  );

  return (
    <Modal title={<SrOnly>{t('commandPalette.title')}</SrOnly>} before={box} atOnce onClose={onClose}>
      <div className={styles.results}>
        <CommandList id={listId} items={items} active={safeActive} onHighlight={setActive} onRun={runCommand} />
        <Status search={search} empty={items.length === 0} />
      </div>
    </Modal>
  );
}
