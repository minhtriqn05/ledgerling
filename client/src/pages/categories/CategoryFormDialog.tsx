import { useTranslation } from 'react-i18next';
import type { Category } from '../../api/types.ts';
import { DEBT_KINDS } from '../../utils/debts.ts';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import Chip from '../../components/Chip/Chip.tsx';
import ColorField from '../../components/Form/ColorField.tsx';
import FieldGroup from '../../components/Form/FieldGroup.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import MoreDetails from '../../components/Form/MoreDetails.tsx';
import IconPicker from '../../components/IconPicker/IconPicker.tsx';
import TextField from '../../components/TextField/TextField.tsx';
import { useCategoryForm } from './useCategoryForm.ts';
import styles from './CategoryFormDialog.module.css';

interface CategoryFormDialogProps {
  category: Category | null;
  type: Category['type'];
  onSaved: (category: Category) => void;
  onDelete: () => void;
  onClose: () => void;
}

// A new category of this type, or "Edit category" when `category` is given: its picture, its name, and all the pictures to choose
// from. A debt category works as one of the four debt kinds, which is chosen once. The four that the debt rules need can only get
// another name. The colour is only a dot in some places, so it stays folded.
export default function CategoryFormDialog({ category, type, onSaved, onDelete, onClose }: CategoryFormDialogProps) {
  const { t } = useTranslation();
  const { fields, change, problems, submit, saving, away } = useCategoryForm({ category, defaultType: type, onSaved });
  const isLocked = category?.system;

  return (
    <FormDialog
      title={category ? t('categories.edit') : t(`categories.newOf.${type}`)}
      saving={saving}
      away={away}
      problems={problems}
      submitLabel={t('entry.save')}
      onSubmit={submit}
      onDelete={category && !isLocked ? onDelete : undefined}
      onClose={onClose}
    >
      <div className={styles.picture}>
        <CategoryMark category={fields} size={112} />
      </div>
      <TextField
        name="name"
        label={t('common.name')}
        placeholder={t(`categories.example.${type}`)}
        autoComplete="off"
        maxLength={30}
        data-autofocus={category ? undefined : ''}
        value={fields.name}
        onChange={(event) => change({ name: event.target.value })}
      />
      {type === 'debt' && !category && (
        <FieldGroup label={t('categories.worksLike')}>
          <div className={styles.kinds}>
            {DEBT_KINDS.map((kind) => (
              <Chip key={kind} chosen={fields.debtKind === kind} disabled={saving} onClick={() => change({ debtKind: kind })}>
                {t(`categories.kind.${kind}`)}
              </Chip>
            ))}
          </div>
        </FieldGroup>
      )}
      {isLocked ? (
        <Hint>{t('categories.systemHint')}</Hint>
      ) : (
        <>
          <FieldGroup label={t('common.icon')}>
            <IconPicker value={fields.icon} name={fields.name} onChange={(icon) => change({ icon })} disabled={saving} />
          </FieldGroup>
          <MoreDetails>
            <ColorField value={fields.color} onChange={(color) => change({ color })} disabled={saving} />
          </MoreDetails>
        </>
      )}
    </FormDialog>
  );
}
