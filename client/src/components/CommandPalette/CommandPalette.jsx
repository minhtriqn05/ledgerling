import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from '../Icon.jsx';
import { useOptionInView } from '../Listbox/useOptionInView.js';
import Modal from '../Modal/Modal.jsx';
import CommandList from './CommandList.jsx';
import { useCommands } from './useCommands.js';
import styles from './CommandPalette.module.css';

// The focus stays in this text box while the arrows move a highlight through the list (aria-activedescendant)
function SearchBox({ listId, activeId, ...rest }) {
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

// Ctrl+K (Cmd+K on a Mac): type to jump to a page, find a transaction by its note or run a command.
// "Change language" turns the list into the languages; Escape goes back from there, or closes.
export default function CommandPalette({ onClose, onQuickAdd }) {
  const { t } = useTranslation();
  const listId = useId();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('all'); // 'all' or 'language'
  const [active, setActive] = useState(0);
  const { items, search } = useCommands({ mode, query, onQuickAdd, onChangeLanguage: () => showMode('language') });
  const safeActive = Math.min(active, Math.max(items.length - 1, 0));
  const activeId = `${listId}-${safeActive}`;
  useOptionInView(activeId);

  function changeQuery(next) {
    setQuery(next);
    setActive(0);
  }

  function showMode(next) {
    setMode(next);
    changeQuery('');
  }

  function runCommand({ run, keepOpen }) {
    if (!keepOpen) onClose();
    run();
  }

  function handleKeyDown(event) {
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
    <Modal title={t('commandPalette.title')} onClose={onClose}>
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
