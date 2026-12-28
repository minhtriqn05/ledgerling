import { useTranslation } from 'react-i18next';
import { useAppOutlet } from '../../components/AppLayout/appOutlet.ts';
import Button from '../../components/Button/Button.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';

// In the place of the charts of a month or a year without anything to draw: it says so, and its button opens the entry sheet
export default function EmptyPeriod({ title, text }: { title: string; text: string }) {
  const { t } = useTranslation();
  const { openEntry } = useAppOutlet();

  return (
    <EmptyState object="bars" title={title} text={text}>
      <Button icon="plus" onClick={() => openEntry()}>
        {t('transactions.add')}
      </Button>
    </EmptyState>
  );
}
