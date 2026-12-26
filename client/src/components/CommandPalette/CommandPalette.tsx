import { useId, useState, type ComponentProps, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from '../Icon.tsx';
import { useOptionInView } from '../Listbox/useOptionInView.ts';
import Modal from '../Modal/Modal.tsx';
import CommandList from './CommandList.tsx';
import type { PaletteCommand } from './paletteCommand.ts';
import { useCommands } from './useCommands.ts';
import styles from './CommandPalette.module.css';

// The focus stays in this text box while the arrows move a highlight through the list (aria-activedescendant)
function SearchBox({ listId, activeId, ...rest }: ComponentProps<'input'> & { listId: string; activeId?: string }) {
  const { t } = useTranslation();
  return (
    <div className={styles.searchBox}>
      <Icon name="search" size={18} />
      <input
        className={styles.input}
        type="text"
        role="combobox"
        name="command-search"
        autoComplete="off"
        spellCheck={false}
        aria-label={t('commandPalette.placeholder')}
        aria-expanded="true"
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        data-autofocus
        data-testid="command-input"
        {...rest}
      />
    </div>
  );
}

// Ctrl+K (Cmd+K on a Mac): type to jump to a page, a category, a wallet or a person, find a transaction by its note, run a
// command, add a transaction ("coffee 35k") or work something out ("350000/3").
// "Change language" turns the list into the languages; Escape goes back from there, or closes.
// onQuickAdd(text) opens Quick add, with this text in its line.
interface CommandPaletteProps {
  onClose: () => void;
  onQuickAdd: (text?: string) => void;
}

export default function CommandPalette({ onClose, onQuickAdd }: CommandPaletteProps) {
  const { t } = useTranslation();
  const listId = useId();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'all' | 'language'>('all');
  const [active, setActive] = useState(0);
  const { items, search } = useCommands({ mode, query, onQuickAdd, onChangeLanguage: () => showMode('language') });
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
    const last = items.length - 1;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(safeActive >= last ? 0 : safeActive + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(safeActive <= 0 ? last : safeActive - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (items[safeActive]) runCommand(items[safeActive]);
    } else if (event.key === 'Escape' && mode === 'language') {
      // preventDefault keeps the dialog open: only the list of languages closes
      event.preventDefault();
      showMode('all');
    }
  }

  return (
    <Modal title={t('commandPalette.title')} atOnce onClose={onClose}>
      <SearchBox
        listId={listId}
        activeId={items.length > 0 ? activeId : undefined}
        placeholder={mode === 'language' ? t('commandPalette.searchLanguage') : t('commandPalette.placeholder')}
        value={query}
        onChange={(event) => changeQuery(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <CommandList id={listId} items={items} active={safeActive} onHighlight={setActive} onRun={runCommand} />
      <p className={styles.status} role="status">
        {search.loading && t('commandPalette.searching')}
        {search.failed && t('commandPalette.searchFailed')}
        {!search.loading && !search.failed && items.length === 0 && t('commandPalette.noResults')}
      </p>
    </Modal>
  );
}
