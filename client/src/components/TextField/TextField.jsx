import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Field from '../Form/Field.jsx';
import { useField } from '../Form/useField.js';
import Icon from '../Icon.jsx';
import InputBox from './InputBox.jsx';
import styles from './TextField.module.css';

// A labelled text input with an optional icon on the left.
// type="password" also gets a button on the right that shows or hides the password.
// children go below the box (a hint, what the app understood). Any other prop (value, onChange, autoComplete, maxLength...)
// goes straight to the <input>.
export default function TextField({ id, name, label, hideLabel, type = 'text', children, ...rest }) {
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
