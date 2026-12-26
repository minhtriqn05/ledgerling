import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Field from '../Form/Field.jsx';
import Icon from '../Icon.jsx';
import InputBox from './InputBox.jsx';
import styles from './TextField.module.css';

// A labelled text input with an optional icon on the left.
// type="password" also gets a button on the right that shows or hides the password.
// children go below the box (a hint, what the app understood). Any other prop (value, onChange, autoComplete, maxLength...)
// goes straight to the <input>.
export default function TextField({ id, label, hideLabel, type = 'text', children, ...rest }) {
  const { t } = useTranslation();
  const generatedId = useId();
  const [visible, setVisible] = useState(false);
  const inputId = id ?? generatedId;
  const isPassword = type === 'password';

  return (
    <Field id={inputId} label={label} hideLabel={hideLabel}>
      <InputBox id={inputId} type={isPassword && visible ? 'text' : type} {...rest}>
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
      {children}
    </Field>
  );
}
