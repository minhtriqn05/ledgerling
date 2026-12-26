import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createGoal, updateGoal } from '../../api/goals.js';
import { useSave } from '../../hooks/useSave.js';
import { presetColors } from '../../utils/presetColors.js';
import { toDateInput, todayInput } from '../../utils/vnDate.js';
import AmountField from '../../components/Form/AmountField.jsx';
import ColorField from '../../components/Form/ColorField.jsx';
import DateField from '../../components/Form/DateField.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import Hint from '../../components/Form/Hint.jsx';
import TextField from '../../components/TextField/TextField.jsx';

// "New savings goal" dialog, or "Edit savings goal" when `goal` is given.
// The page mounts it only while it is open, so the fields start from the props each time.
// onSaved(goal) receives the goal returned by the API.
export default function GoalFormDialog({ goal, onSaved, onClose }) {
  const { t } = useTranslation();
  const isEdit = Boolean(goal);
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal ? String(goal.targetAmount) : ''); // digits only
  const [deadline, setDeadline] = useState(goal?.deadline ? toDateInput(goal.deadline) : '');
  const [color, setColor] = useState(() => goal?.color.toUpperCase() ?? presetColors()[0].hex);
  const { saving, error, setError, save } = useSave(onSaved);

  function handleSubmit() {
    // Basic checks first; the server validates again.
    if (!name.trim()) return setError(t('form.enterName'));
    if (!Number(target)) return setError(t('goals.enterTarget'));
    // A new goal needs a deadline after today. An old goal may keep a deadline that has passed.
    // Same format, so comparing the strings compares the days.
    if (!isEdit && deadline && deadline <= todayInput()) return setError(t('goals.deadlineFuture'));

    const data = { name: name.trim(), targetAmount: Number(target), deadline: deadline || null, color };
    save(() => (isEdit ? updateGoal(goal._id, data) : createGoal(data)));
  }

  return (
    <FormDialog
      title={isEdit ? t('goals.edit') : t('goals.new')}
      saving={saving}
      error={error}
      submitLabel={isEdit ? t('common.saveChanges') : t('goals.save')}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <TextField
        id="goal-name"
        label={t('common.name')}
        autoComplete="off"
        placeholder={t('goals.namePlaceholder')}
        maxLength={60}
        data-autofocus
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <AmountField id="goal-target" label={t('goals.target')} value={target} onChange={setTarget} />
      <DateField id="goal-deadline" label={t('goals.deadline')} clearable value={deadline} onChange={setDeadline} />
      <ColorField value={color} onChange={setColor} disabled={saving} />
      {isEdit && <Hint>{t('goals.editHint')}</Hint>}
    </FormDialog>
  );
}
