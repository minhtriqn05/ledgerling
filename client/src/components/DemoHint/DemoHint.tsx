import { useTranslation } from 'react-i18next';
import { keptMe } from '../../data/me.ts';
import Hint from '../Form/Hint.tsx';

// In the forms where somebody writes down what they have spent: everybody who tries the demo sees the same account
export default function DemoHint() {
  const { t } = useTranslation();
  return keptMe()?.isDemo ? <Hint>{t('quickAdd.demoShared')}</Hint> : null;
}
