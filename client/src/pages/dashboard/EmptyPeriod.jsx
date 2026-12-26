import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';

// In the place of the charts of a month or a year without anything to draw: it says so, and leads to the page where a
// transaction is added.
export default function EmptyPeriod({ title, text }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <EmptyState icon="chart" title={title} text={text}>
      <Button needsNetwork icon="plus" onClick={() => navigate('/transactions')}>
        {t('transactions.add')}
      </Button>
    </EmptyState>
  );
}
