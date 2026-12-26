import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.jsx';
import styles from './CardNote.module.css';

// What a card says when it has nothing to show: there is nothing yet, or it could not be loaded.
// onRetry adds "Try again" below the text, children another button.
export default function CardNote({ text, onRetry, children }) {
  const { t } = useTranslation();
  const note = <p className={styles.text}>{text}</p>;
  if (!onRetry && !children) return note;

  return (
    <div className={styles.withButton}>
      {note}
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {t('common.tryAgain')}
        </Button>
      )}
      {children}
    </div>
  );
}
