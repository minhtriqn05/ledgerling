import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.tsx';
import styles from './CardNote.module.css';

// What a card says when it has nothing to show: there is nothing yet, or it could not be loaded.
// onRetry adds "Try again" below the text, children another button.
interface CardNoteProps {
  text: string;
  onRetry?: () => void;
  children?: ReactNode;
}

export default function CardNote({ text, onRetry, children }: CardNoteProps) {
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
