import { useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';

// In the place of the charts of a month or a year without anything to draw: it says so, and its button opens Quick add right
// here (the dialog belongs to the layout, see PageArea.tsx).
export default function EmptyPeriod({ title, text }: { title: string; text: string }) {
  const { t } = useTranslation();
  const layout = useOutletContext<{ openQuickAdd: () => void } | undefined>();

  return (
    <EmptyState title={title} text={text}>
      <Button needsNetwork icon="plus" onClick={layout?.openQuickAdd}>
        {t('transactions.add')}
      </Button>
    </EmptyState>
  );
}
