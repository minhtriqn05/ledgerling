import { useTranslation } from 'react-i18next';
import type { Category } from '../../api/types.ts';
import { DEBT_KINDS } from '../../utils/debts.ts';
import Button from '../../components/Button/Button.tsx';
import Card, { CardHeader } from '../../components/Card/Card.tsx';
import CategoryChip from '../../components/CategoryChip/CategoryChip.tsx';
import ColorField from '../../components/Form/ColorField.tsx';
import FieldGroup from '../../components/Form/FieldGroup.tsx';
import Form from '../../components/Form/Form.tsx';
import SelectField from '../../components/Form/SelectField.tsx';
import IconPicker from '../../components/IconPicker/IconPicker.tsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import TextField from '../../components/TextField/TextField.tsx';
import { useCategoryForm } from './useCategoryForm.ts';
import styles from './CategoryForm.module.css';

interface TypeFieldProps {
  value: Category['type'];
  onChange: (type: Category['type']) => void;
  locked: boolean;
  disabled: boolean;
}

// locked: the type of a category that exists cannot change
function TypeField({ value, onChange, locked, disabled }: TypeFieldProps) {
  const { t } = useTranslation();
  const options: { value: Category['type']; label: string; tone?: 'income' | 'expense' }[] = [
    { value: 'expense', label: t('common.expense'), tone: 'expense' },
    { value: 'income', label: t('common.income'), tone: 'income' },
    { value: 'debt', label: t('common.debt') },
  ];
  return (
    <FieldGroup label={t('common.type')}>
      <SegmentedControl block options={options} value={value} onChange={onChange} disabled={locked || disabled} />
      {locked && <p className={styles.hint}>{t('categories.typeLocked')}</p>}
    </FieldGroup>
  );
}

// '' while none is chosen
type ChosenKind = NonNullable<Category['debtKind']> | '';

interface DebtKindFieldProps {
  value: ChosenKind;
  onChange: (debtKind: ChosenKind) => void;
  isSystem: boolean | undefined;
  disabled: boolean;
}

// A debt category must say which of the four debt kinds it works as (Cho vay, Đi vay, Thu nợ, Trả nợ): its money then
// moves the same way. isSystem: one of the default debt categories, which the app needs.
function DebtKindField({ value, onChange, isSystem, disabled }: DebtKindFieldProps) {
  const { t } = useTranslation();
  const options: { value: ChosenKind; label: string }[] = DEBT_KINDS.map((kind) => ({ value: kind, label: t(`categories.kind.${kind}`) }));
  if (!value) options.unshift({ value: '', label: t('categories.chooseKindOption') });
  return (
    <div>
      <SelectField
        name="debtKind"
        label={t('categories.kindLabel')}
        value={value}
        options={options}
        onChange={onChange}
        disabled={disabled}
      />
      <p className={styles.hint}>{value ? t(`categories.kindHint.${value}`) : t('categories.kindIntro')}</p>
      {isSystem && <p className={styles.hint}>{t('categories.systemHint')}</p>}
    </div>
  );
}

interface CategoryFormProps {
  category: Category | null;
  defaultType: Category['type'];
  autoFocus: boolean;
  onShow: (type: Category['type']) => void;
  onSaved: (category: Category) => void;
  onCancel: () => void;
}

// "New category" form, or "Edit category" when `category` is given.
// The page gives the form a new `key` each time it opens it, so the fields start again from the props.
// onShow(type) runs when the category appears in the list, before the API has answered: the page turns to the list of its
// type. onSaved(category) receives the category returned by the API.
export default function CategoryForm({ category, defaultType, autoFocus, onShow, onSaved, onCancel }: CategoryFormProps) {
  const { t } = useTranslation();
  const { fields, change, problems, submit, saving } = useCategoryForm({ category, defaultType, onShow, onSaved });
  const isEdit = Boolean(category);

  return (
    <Card>
      <CardHeader
        title={isEdit ? t('categories.edit') : t('categories.new')}
        subtitle={isEdit ? t('categories.editSubtitle') : t('categories.newSubtitle')}
      />

      <Form problems={problems} onSubmit={submit}>
        <TextField
          name="name"
          label={t('common.name')}
          placeholder={t('categories.namePlaceholder')}
          autoComplete="off"
          maxLength={30}
          autoFocus={autoFocus}
          value={fields.name}
          onChange={(event) => change({ name: event.target.value })}
        />
        <TypeField value={fields.type} onChange={(type) => change({ type })} locked={isEdit} disabled={saving} />
        {fields.type === 'debt' && (
          <DebtKindField
            value={fields.debtKind}
            onChange={(debtKind) => change({ debtKind })}
            isSystem={category?.system}
            disabled={isEdit || saving}
          />
        )}
        <ColorField value={fields.color} onChange={(color) => change({ color })} disabled={saving} />
        <FieldGroup label={t('common.icon')}>
          <IconPicker value={fields.icon} onChange={(icon) => change({ icon })} color={fields.color} disabled={saving} />
        </FieldGroup>

        {/* How the category will look in lists: a chip with its icon */}
        <div className={styles.preview}>
          <span className={styles.previewLabel}>{t('common.preview')}</span>
          <CategoryChip category={fields} text={fields.name.trim() || t('categories.namePreview')} />
        </div>

        {isEdit ? (
          <div className={styles.actions}>
            <Button variant="secondary" onClick={onCancel} disabled={saving}>
              {t('common.cancel')}
            </Button>
            <Button needsNetwork type="submit" disabled={saving}>
              {saving ? t('common.saving') : t('common.saveChanges')}
            </Button>
          </div>
        ) : (
          <Button needsNetwork type="submit" block disabled={saving}>
            {saving ? t('common.creating') : t('categories.create')}
          </Button>
        )}
      </Form>
    </Card>
  );
}
