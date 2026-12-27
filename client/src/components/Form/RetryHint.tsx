import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../Button/Button.tsx';
import Hint from './Hint.tsx';
import styles from './Form.module.css';

// In the place of a list that could not be loaded: what is missing, and "Try again"
export default function RetryHint({ onRetry, children }: { onRetry: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className={styles.failed}>
      <Hint>{children}</Hint>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        {t('common.tryAgain')}
      </Button>
    </div>
  );
}
