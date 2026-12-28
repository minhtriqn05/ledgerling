import { useTranslation } from 'react-i18next';
import { ICON_GROUPS, resolveCategoryIcon } from '../../utils/categoryIcons.ts';
import CategoryMark from '../CategoryMark/CategoryMark.tsx';
import styles from './IconPicker.module.css';

interface IconPickerProps {
  value: string | null;
  name: string;
  onChange: (icon: string | null) => void;
  disabled?: boolean;
}

// All the pictures a category can have. value: the stored one (a name, an older emoji, or null). Until one is chosen the app takes
// the one that fits the name, so that one is marked; a press on the marked one leaves it to the app again.
export default function IconPicker({ value, name, onChange, disabled = false }: IconPickerProps) {
  const { t } = useTranslation();
  const { picture } = resolveCategoryIcon({ icon: value, name });

  return (
    <div className={styles.grid}>
      {ICON_GROUPS.flatMap(({ id, icons }) =>
        icons.map((icon, index) => (
          <button
            key={icon}
            type="button"
            aria-label={t('icons.nameInGroup', { group: t(`icons.groups.${id}`), number: index + 1 })}
            aria-pressed={icon === picture}
            disabled={disabled}
            data-testid={`icon-${icon}`}
            onClick={() => onChange(icon === value ? null : icon)}
          >
            <CategoryMark category={{ name, icon }} size={46} />
          </button>
        ))
      )}
    </div>
  );
}
