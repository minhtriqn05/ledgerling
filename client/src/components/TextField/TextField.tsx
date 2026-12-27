import { useState, type ComponentProps, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Field from '../Form/Field.tsx';
import { useField } from '../Form/useField.ts';
import Icon, { type IconName } from '../Icon.tsx';
import InputBox from './InputBox.tsx';
import styles from './TextField.module.css';

// A labelled text input with an optional icon on the left.
// type="password" also gets a button on the right that shows or hides the password.
// children go below the box (a hint, what the app understood). Any other prop (value, onChange, autoComplete, maxLength...)
// goes straight to the <input>.
interface TextFieldProps extends ComponentProps<'input'> {
  label: ReactNode;
  icon?: IconName;
  hideLabel?: boolean;
}

export default function TextField({ id, name, label, hideLabel, type = 'text', children, ...rest }: TextFieldProps) {
  const { t } = useTranslation();
  const { field, control } = useField(name, id);
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <Field {...field} label={label} hideLabel={hideLabel} below={children}>
      <InputBox name={name} type={isPassword && visible ? 'text' : type} {...control} {...rest}>
        {isPassword && (
          <button
            type="button"
            className={styles.toggle}
            aria-label={t('auth.showPassword')}
            aria-pressed={visible}
            onClick={() => setVisible((current) => !current)}
          >
            <Icon name="eye" size={18} />
          </button>
        )}
      </InputBox>
    </Field>
  );
}
