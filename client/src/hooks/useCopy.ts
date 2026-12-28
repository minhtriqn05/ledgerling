import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../context/ToastContext.tsx';

const SAYS_SO_MS = 2000;

// Puts a text on the clipboard. copied: it has just been done, so the button can say so for a moment.
export function useCopy() {
  const { t } = useTranslation();
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), SAYS_SO_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // The browser may forbid it; the text can still be marked by hand
      toast.error(t('common.notCopied'));
    }
  }
  return { copied, copy };
}
