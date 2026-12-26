import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createGoal, updateGoal } from '../../api/goals.js';
import { seenVersion } from '../../api/versions.js';
import { goalsInOrder } from '../../data/order.js';
import { savedIn } from '../../data/patch.js';
import { allGoals } from '../../data/queries.js';
import { useSave } from '../../hooks/useSave.js';
import { presetColors } from '../../utils/presetColors.js';
import { toDateInput, todayInput } from '../../utils/vnDate.js';
import AmountField from '../../components/Form/AmountField.jsx';
import ColorField from '../../components/Form/ColorField.jsx';
import DateField from '../../components/Form/DateField.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import Hint from '../../components/Form/Hint.jsx';
import TextField from '../../components/TextField/TextField.jsx';

const NOTHING_SAVED = { savedAmount: 0, completed: false };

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
  const { saving, away, save } = useSave(onSaved);
  // A new goal needs a deadline after today. An old goal may keep a deadline that has passed.
  // Same format, so comparing the strings compares the days.
  const isLate = !isEdit && deadline && deadline <= todayInput();
  const problems = {
    name: name.trim() ? '' : t('form.enterName'),
    target: Number(target) ? '' : t('goals.enterTarget'),
    deadline: isLate ? t('goals.deadlineFuture') : '',
  };

  function handleSubmit() {
    const data = { name: name.trim(), targetAmount: Number(target), deadline: deadline || null, color };
    const request = () => (isEdit ? updateGoal(goal._id, { ...data, version: seenVersion(goal) }) : createGoal(data));
    const { send, show } = savedIn(allGoals.key, { ...(goal ?? NOTHING_SAVED), ...data }, request, goalsInOrder);
    save(send, show);
  }

  return (
    <FormDialog
      title={isEdit ? t('goals.edit') : t('goals.new')}
      saving={saving}
      away={away}
      problems={problems}
      submitLabel={isEdit ? t('common.saveChanges') : t('goals.save')}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <TextField
        name="name"
        label={t('common.name')}
        autoComplete="off"
        placeholder={t('goals.namePlaceholder')}
        maxLength={60}
        data-autofocus
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <AmountField name="target" label={t('goals.target')} value={target} onChange={setTarget} />
      <DateField name="deadline" label={t('goals.deadline')} clearable value={deadline} onChange={setDeadline} />
      <ColorField value={color} onChange={setColor} disabled={saving} />
      {isEdit && <Hint>{t('goals.editHint')}</Hint>}
    </FormDialog>
  );
}
