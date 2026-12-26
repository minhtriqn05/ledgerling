import { useTranslation } from 'react-i18next';
import TextField from '../TextField/TextField.jsx';

// The optional note of a transaction, a rule, a debt... value and onChange hold the text.
export default function NoteField({ onChange, ...rest }) {
  const { t } = useTranslation();
  return (
    <TextField
      label={t('common.note')}
      placeholder={t('common.optional')}
      autoComplete="off"
      maxLength={200}
      onChange={(event) => onChange(event.target.value)}
      {...rest}
    />
  );
}
