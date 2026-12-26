import { useTranslation } from 'react-i18next';
import Button from '../Button/Button.jsx';
import Hint from './Hint.jsx';
import styles from './Form.module.css';

// In the place of a list that could not be loaded: what is missing, and "Try again"
export default function RetryHint({ onRetry, children }) {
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
