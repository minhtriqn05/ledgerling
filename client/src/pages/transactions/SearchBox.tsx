import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from '../../components/Icon.tsx';
import InputBox from '../../components/TextField/InputBox.tsx';
import { useSearchText } from '../../hooks/useSearchText.ts';
import type { TransactionsList } from './useTransactions.ts';
import styles from './SearchBox.module.css';

// The search box of the filter bar, with a button that empties it while there is text. The text is its own until the typing
// stops, so a key draws nothing but this box. q and change: see useSearchText.
export default function SearchBox({ q, change }: { q: string; change: TransactionsList['change'] }) {
  const { t } = useTranslation();
  const [text, setText] = useSearchText(q, change);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleClear() {
    setText('');
    change({ q: '' });
    inputRef.current!.focus();
  }

  return (
    <InputBox
      ref={inputRef}
      icon="search"
      round
      className={styles.search}
      type="search"
      value={text}
      onChange={(event) => setText(event.target.value)}
      placeholder={t('transactions.searchExample')}
      aria-label={t('transactions.search')}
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
