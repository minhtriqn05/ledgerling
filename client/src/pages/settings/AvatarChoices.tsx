import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Avatar as Picture } from '../../api/types.ts';
import { AVATAR_GROUPS, AVATAR_GROUP_KEYS, groupOfAvatar, type AvatarGroup } from '../../utils/avatarCatalog.ts';
import Avatar from '../../components/Avatar/Avatar.tsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import styles from './AvatarChoices.module.css';

// What a screen reader calls one of them
function useNameOf() {
  const { t } = useTranslation();
  return (group: AvatarGroup, id: string, index: number) => {
    if (group === 'scenes') return t(`goals.scenes.${id}.name`);
    return group === 'letters' ? t('avatar.letterColor', { number: index + 1 }) : t(`avatar.names.${id}`);
  };
}

// The ready-made avatars, in four groups. It opens on the group of the one that is picked.
// name: whose first letter stands on the colors. picked: marked when it is ready-made. onChoose(id) gets the one that is pressed.
interface AvatarChoicesProps {
  name: string;
  picked: Picture | null;
  disabled: boolean;
  onChoose: (id: string) => void;
}

export default function AvatarChoices({ name, picked, disabled, onChoose }: AvatarChoicesProps) {
  const { t } = useTranslation();
  const nameOf = useNameOf();
  const chosenId = picked?.type === 'preset' ? picked.value : null;
  const [group, setGroup] = useState(() => groupOfAvatar(chosenId ?? '') ?? AVATAR_GROUP_KEYS[0]!);

  return (
    <>
      <SegmentedControl
        block
        label={t('avatar.groupsLabel')}
        value={group}
        onChange={setGroup}
        options={AVATAR_GROUP_KEYS.map((key) => ({ value: key, label: t(`avatar.groups.${key}`) }))}
      />
      <div className={styles.grid} role="group" aria-label={t(`avatar.groups.${group}`)}>
        {AVATAR_GROUPS[group].map((id, index) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === chosenId}
            aria-label={nameOf(group, id, index)}
            data-avatar-id={id}
            className={styles.choice}
            disabled={disabled}
            onClick={() => onChoose(id)}
          >
            <Avatar name={name} avatar={{ type: 'preset', value: id }} size="fill" />
          </button>
        ))}
      </div>
    </>
  );
}
