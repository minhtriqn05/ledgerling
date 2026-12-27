import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { presetColors } from '../../utils/presetColors.ts';
import Icon from '../Icon.tsx';
import FieldGroup from './FieldGroup.tsx';
import styles from './Form.module.css';

// The 8 preset colors of a category, a wallet or a savings goal. value and onChange hold the hex code.
interface ColorFieldProps {
  value: string;
  onChange: (hex: string) => void;
  disabled?: boolean;
}

export default function ColorField({ value, onChange, disabled }: ColorFieldProps) {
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
