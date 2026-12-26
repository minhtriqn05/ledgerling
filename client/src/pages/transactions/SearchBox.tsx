import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Icon from '../../components/Icon.tsx';
import InputBox from '../../components/TextField/InputBox.tsx';
import { useSearchText } from '../../hooks/useSearchText.ts';
import type { TransactionsList } from './useTransactions.ts';
import styles from './SearchBox.module.css';

// The search box of the filter bar, with a button that empties it while there is text. The text is its own until the typing
// stops, so a key draws nothing but this box. q and change: see useSearchText.
// data-hotkey-search: the "/" key finds the box by it.
export default function SearchBox({ q, change }: { q: string; change: TransactionsList['change'] }) {
  const { t } = useTranslation();
  const [text, setText] = useSearchText(q, change);
  const inputRef = useRef<HTMLInputElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  // The "/" key on another page lands here with a request to focus the search box
  useEffect(() => {
    // The state of an address can be anything; the "/" key puts this in it
    if (!(location.state as { focusSearch?: boolean } | null)?.focusSearch) return;
    inputRef.current!.focus();
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [location, navigate]);

  function handleClear() {
    setText('');
    change({ q: '' });
    inputRef.current!.focus();
  }

  return (
    <InputBox
      ref={inputRef}
      data-hotkey-search
      icon="search"
      round
      className={styles.search}
      type="search"
      value={text}
      onChange={(event) => setText(event.target.value)}
      placeholder={t('transactions.searchNotes')}
      aria-label={t('transactions.searchNotes')}
      maxLength={100}
    >
      {text && (
        <button type="button" className={styles.clear} aria-label={t('transactions.clearSearch')} onClick={handleClear}>
          <Icon name="x" size={14} />
        </button>
      )}
    </InputBox>
  );
}
