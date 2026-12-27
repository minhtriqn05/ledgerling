import { useTranslation } from 'react-i18next';
import { createGoal, updateGoal } from '../../api/goals.ts';
import type { Goal } from '../../api/types.ts';
import { seenVersion } from '../../api/versions.ts';
import { goalsInOrder } from '../../data/order.ts';
import { savedIn } from '../../data/patch.ts';
import { allGoals } from '../../data/queries.ts';
import { useDraftFields } from '../../hooks/useDraft.ts';
import { useSave } from '../../hooks/useSave.ts';
import { presetColors } from '../../utils/presetColors.ts';
import { toDateInput, todayInput } from '../../utils/vnDate.ts';
import AmountField from '../../components/Form/AmountField.tsx';
import ColorField from '../../components/Form/ColorField.tsx';
import DateField from '../../components/Form/DateField.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import TextField from '../../components/TextField/TextField.tsx';

// The fields of the goal that is edited, or of a new one
const startFields = (goal: Goal | null | undefined) => ({
  name: goal?.name ?? '',
  target: goal ? String(goal.targetAmount) : '', // digits only
  deadline: goal?.deadline ? toDateInput(goal.deadline) : '',
  color: goal?.color.toUpperCase() ?? presetColors()[0]!.hex,
});

const NOTHING_SAVED = { savedAmount: 0, completed: false };

interface GoalFormDialogProps {
  goal: Goal | null | undefined;
  onSaved: (goal: Goal) => void;
  onClose: () => void;
}

// "New savings goal" dialog, or "Edit savings goal" when `goal` is given.
// The page mounts it only while it is open, so the fields start from the props each time.
// onSaved(goal) receives the goal returned by the API.
export default function GoalFormDialog({ goal, onSaved, onClose }: GoalFormDialogProps) {
  const { t } = useTranslation();
  const isEdit = Boolean(goal);
  const { saving, away, save } = useSave(onSaved);
  const [{ name, target, deadline, color }, change] = useDraftFields(`goal.${goal?._id ?? 'new'}`, () => startFields(goal), saving);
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
    // isEdit says that there is a goal
    const request = () => (isEdit ? updateGoal(goal!._id, { ...data, version: seenVersion(goal!) }) : createGoal(data));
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
        onChange={(event) => change({ name: event.target.value })}
      />
      <AmountField name="target" label={t('goals.target')} value={target} onChange={(next) => change({ target: next })} />
      <DateField name="deadline" label={t('goals.deadline')} clearable value={deadline} onChange={(next) => change({ deadline: next })} />
      <ColorField value={color} onChange={(next) => change({ color: next })} disabled={saving} />
      {isEdit && <Hint>{t('goals.editHint')}</Hint>}
    </FormDialog>
  );
}
