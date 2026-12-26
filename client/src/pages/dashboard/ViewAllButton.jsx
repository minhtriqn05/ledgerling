import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.jsx';

// The button next to the title of a card that opens the page with everything the card shows a part of
export default function ViewAllButton({ to }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Button variant="secondary" size="sm" onClick={() => navigate(to)}>
      {t('common.viewAll')}
    </Button>
  );
}
