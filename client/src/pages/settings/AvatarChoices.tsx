import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Avatar } from '../../api/types.ts';
import { AVATAR_GROUPS, AVATAR_GROUP_KEYS, groupOfAvatar } from '../../utils/avatarCatalog.ts';
import { presetAvatarUrl } from '../../utils/avatarAssets.ts';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import styles from './AvatarChoices.module.css';

// The 32 ready-made avatars, in four tabs. It opens on the tab of the avatar the user has.
// avatar: the one of the user, which is marked when it is ready-made. onChoose(id) gets the one that is clicked.
interface AvatarChoicesProps {
  avatar?: Avatar | null;
  disabled: boolean;
  onChoose: (id: string) => void;
}

export default function AvatarChoices({ avatar, disabled, onChoose }: AvatarChoicesProps) {
  const { t } = useTranslation();
  const chosenId = avatar?.type === 'preset' ? avatar.value : null;
  const [group, setGroup] = useState(() => groupOfAvatar(chosenId ?? '') ?? AVATAR_GROUP_KEYS[0]!);

  return (
    <>
      <div className={styles.groups}>
        <SegmentedControl
          label={t('avatar.groupsLabel')}
          value={group}
          onChange={setGroup}
          options={AVATAR_GROUP_KEYS.map((key) => ({ value: key, label: t(`avatar.groups.${key}`) }))}
        />
      </div>
      <div className={styles.grid} role="radiogroup" aria-label={t(`avatar.groups.${group}`)}>
        {AVATAR_GROUPS[group].map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={id === chosenId}
            aria-label={t(`avatar.names.${id}`)}
            title={t(`avatar.names.${id}`)}
            data-avatar-id={id}
            className={`${styles.choice} ${id === chosenId ? styles.selected : ''}`}
            disabled={disabled}
            onClick={() => onChoose(id)}
          >
            <img src={presetAvatarUrl(id) ?? undefined} alt="" draggable="false" />
          </button>
        ))}
      </div>
    </>
  );
}
