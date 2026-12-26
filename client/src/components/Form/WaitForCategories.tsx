import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Hint from './Hint.tsx';
import RetryHint from './RetryHint.tsx';

interface WaitForCategoriesProps {
  answer: { loading: boolean; error: string; reload: () => void };
  children: ReactNode;
}

// The part of a form that needs the categories. While they are on their way, or when that failed, it says so instead.
// answer: { loading, error, reload } of useAnswer (data/useAnswer.ts).
export default function WaitForCategories({ answer: { loading, error, reload }, children }: WaitForCategoriesProps) {
  const { t } = useTranslation();
  if (loading) return <Hint>{t('categories.loading')}</Hint>;
  if (error) return <RetryHint onRetry={reload}>{t('categories.loadFailed')}</RetryHint>;
  return children;
}
