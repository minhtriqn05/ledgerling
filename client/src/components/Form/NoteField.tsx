import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import TextField from '../TextField/TextField.tsx';

interface NoteFieldProps extends Omit<ComponentProps<typeof TextField>, 'label' | 'onChange'> {
  label?: ComponentProps<typeof TextField>['label'];
  onChange: (note: string) => void;
}

// The optional note of a transaction, a rule, a debt... value and onChange hold the text.
export default function NoteField({ onChange, ...rest }: NoteFieldProps) {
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
