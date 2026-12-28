import { useId, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import Field from '../Form/Field.tsx';
import TagInput from '../TagInput/TagInput.tsx';

// The tags of a transaction, with their label: in Quick add and in the transaction form. The other props are those of
// TagInput (value, onChange, suggestions, disabled).
export default function TagsField(tagInput: Omit<ComponentProps<typeof TagInput>, 'id'>) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <Field id={id} label={t('common.tags')}>
      <TagInput id={id} {...tagInput} />
    </Field>
  );
}
