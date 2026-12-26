import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { presetColors } from '../../utils/presetColors.js';
import Icon from '../Icon.jsx';
import FieldGroup from './FieldGroup.jsx';
import styles from './Form.module.css';

// The 8 preset colors of a category, a wallet or a savings goal. value and onChange hold the hex code.
export default function ColorField({ value, onChange, disabled }) {
  const { t } = useTranslation();
  const colors = useMemo(() => presetColors(), []);
  return (
    <FieldGroup label={t('common.color')}>
      <div className={styles.swatches}>
        {colors.map(({ token, name, hex }) => (
          <button
            key={token}
            type="button"
            className={hex === value ? `${styles.swatch} ${styles.swatchSelected}` : styles.swatch}
            style={{ '--tone': `var(${token})` }}
            aria-label={t(`colors.${name}`)}
            aria-pressed={hex === value}
            disabled={disabled}
            onClick={() => onChange(hex)}
          >
            {hex === value && <Icon name="check" size={16} />}
          </button>
        ))}
      </div>
    </FieldGroup>
  );
}
