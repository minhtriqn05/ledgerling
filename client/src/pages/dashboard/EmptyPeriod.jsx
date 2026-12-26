import { useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';

// In the place of the charts of a month or a year without anything to draw: it says so, and its button opens Quick add right
// here (the dialog belongs to the layout, see PageArea.jsx).
export default function EmptyPeriod({ title, text }) {
  const { t } = useTranslation();
  const layout = useOutletContext();

  return (
    <EmptyState icon="chart" title={title} text={text}>
      <Button needsNetwork icon="plus" onClick={layout?.openQuickAdd}>
        {t('transactions.add')}
      </Button>
    </EmptyState>
  );
}
