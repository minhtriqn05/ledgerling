import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../Button/Button.tsx';
import EmptyState from '../EmptyState/EmptyState.tsx';

// A failed load in the place of what should be there: the compass, why (message), and (when onRetry is given) a button that tries again
export default function ErrorState({ message, onRetry }: { message: ReactNode; onRetry?: () => void }) {
  const { t } = useTranslation();

  return (
    <div role="alert">
      <EmptyState object="compass" title={t('common.notOpened')} text={message}>
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            {t('common.tryAgain')}
          </Button>
        )}
      </EmptyState>
    </div>
  );
}
