import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import Icon from '../../components/Icon.jsx';
import InputBox from '../../components/TextField/InputBox.jsx';
import styles from './SearchBox.module.css';

// The search box of the filter bar, with a button that empties it while there is text.
// data-hotkey-search: the "/" key finds the box by it.
export default function SearchBox({ value, onChange, onClear }) {
  const { t } = useTranslation();
  const inputRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  // The "/" key on another page lands here with a request to focus the search box
  useEffect(() => {
    if (!location.state?.focusSearch) return;
    inputRef.current.focus();
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [location, navigate]);

  function handleClear() {
    onClear();
    inputRef.current.focus();
  }

  return (
    <InputBox
      ref={inputRef}
      data-hotkey-search
      icon="search"
      round
      className={styles.search}
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={t('transactions.searchNotes')}
      aria-label={t('transactions.searchNotes')}
      maxLength={100}
    >
      <AnimatePresence>
        {value && (
          <motion.button
            type="button"
            className={styles.clear}
            aria-label={t('transactions.clearSearch')}
            onClick={handleClear}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.15 }}
          >
            <Icon name="x" size={14} />
          </motion.button>
        )}
      </AnimatePresence>
    </InputBox>
  );
}
