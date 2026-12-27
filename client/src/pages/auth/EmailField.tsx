import { useTranslation } from 'react-i18next';
import TextField from '../../components/TextField/TextField.tsx';

// The email field of the Login and Register pages. onChange gets the text.
export default function EmailField({ value, onChange }: { value: string; onChange: (email: string) => void }) {
  const { t } = useTranslation();
  return (
    <TextField
      name="email"
      label={t('auth.email')}
      icon="mail"
      type="email"
      autoComplete="email"
      required
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
