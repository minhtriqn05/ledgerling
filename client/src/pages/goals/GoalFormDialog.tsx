import { useTranslation } from 'react-i18next';
import { createGoal, updateGoal } from '../../api/goals.ts';
import type { Goal } from '../../api/types.ts';
import { seenVersion } from '../../api/versions.ts';
import { goalsInOrder } from '../../data/order.ts';
import { savedIn } from '../../data/patch.ts';
import { allGoals } from '../../data/queries.ts';
import { useChoices } from '../../data/useAnswer.ts';
import { useDraftFields } from '../../hooks/useDraft.ts';
import { useSave } from '../../hooks/useSave.ts';
import { formatNumber } from '../../utils/format.ts';
import { freeScene, sceneOf } from '../../utils/goalScenes.ts';
import { presetColors } from '../../utils/presetColors.ts';
import { toDateInput, todayInput } from '../../utils/vnDate.ts';
import AmountField from '../../components/Form/AmountField.tsx';
import DateField from '../../components/Form/DateField.tsx';
import FieldRow from '../../components/Form/FieldRow.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import TextField from '../../components/TextField/TextField.tsx';
import ScenePicker, { GoalPreview } from './ScenePicker.tsx';

// The fields of the goal that is edited, or of a new one, which starts with a landscape that no other goal has
const startFields = (goal: Goal | null | undefined, others: Goal[]) => ({
  name: goal?.name ?? '',
  target: goal ? String(goal.targetAmount) : '', // digits only
  deadline: goal?.deadline ? toDateInput(goal.deadline) : '',
  scene: goal ? sceneOf(goal) : freeScene(others),
});

const EXAMPLE_TARGET = 5_000_000;
const NOTHING_SAVED = { savedAmount: 0, completed: false };

interface GoalFormDialogProps {
  goal: Goal | null | undefined;
  onSaved: (goal: Goal) => void;
  onDelete?: () => void; // only for a goal that exists
  onClose: () => void;
}

// "New savings goal" dialog, or "Edit savings goal" when `goal` is given.
// The page mounts it only while it is open, so the fields start from the props each time.
// onSaved(goal) receives the goal returned by the API.
export default function GoalFormDialog({ goal, onSaved, onDelete, onClose }: GoalFormDialogProps) {
  const { t } = useTranslation();
  const isEdit = Boolean(goal);
  const { saving, away, save } = useSave(onSaved);
  const others = useChoices(allGoals).data ?? [];
  const [{ name, target, deadline, scene }, change] = useDraftFields(`goal.${goal?._id ?? 'new'}`, () => startFields(goal, others), saving);
  // A new goal needs a deadline after today. An old goal may keep a deadline that has passed.
  // Same format, so comparing the strings compares the days.
  const isLate = !isEdit && deadline && deadline <= todayInput();
  const problems = {
    name: name.trim() ? '' : t('form.enterName'),
    target: Number(target) ? '' : t('goals.enterTarget'),
    deadline: isLate ? t('goals.deadlineFuture') : '',
  };

  function handleSubmit() {
    // The color of a goal is from before it had a landscape. The API still keeps it.
    const data = { name: name.trim(), targetAmount: Number(target), deadline: deadline || null, scene, color: goal?.color ?? presetColors()[0]!.hex };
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
      submitLabel={t(isEdit ? 'entry.save' : 'goals.create')}
      onSubmit={handleSubmit}
      onDelete={isEdit ? onDelete : undefined}
      deleteLabel={t('goals.delete')}
      onClose={onClose}
    >
      <GoalPreview name={name.trim()} scene={scene} />
      <FieldRow>
        <TextField
          name="name"
          data-autofocus={goal ? undefined : ''}
          label={t('goals.what')}
          autoComplete="off"
          placeholder={t('goals.namePlaceholder')}
          maxLength={60}
          value={name}
          onChange={(event) => change({ name: event.target.value })}
        />
        <AmountField name="target" label={t('goals.howMuch')} placeholder={formatNumber(EXAMPLE_TARGET)} value={target} onChange={(next) => change({ target: next })} />
      </FieldRow>
      <ScenePicker value={scene} onChange={(next) => change({ scene: next })} disabled={saving} />
      <DateField name="deadline" label={t('goals.deadline')} clearable value={deadline} onChange={(next) => change({ deadline: next })} />
    </FormDialog>
  );
}
