import type { Avatar as Picture } from '../../api/types.ts';
import { avatarTone, initialOf } from '../../utils/avatar.ts';
import { avatarSrc } from '../../utils/avatarAssets.ts';
import styles from './Avatar.module.css';

interface AvatarProps {
  name: string;
  avatar?: Picture | null;
  size?: 'xs' | 'sm' | 'xl';
}

// A round avatar. With `avatar` ({ type: 'preset' | 'upload', value } from the user) it shows the picture: one of the
// ready-made drawings or the user's own photo. Without one (or when the picture is not valid) it shows the first letter
// of the name on a soft color that depends on the name.
// size: 'xs' (a table row), 'sm' (the menu) or 'xl' (the profile picker).
// It is decoration, the name is always written next to it.
export default function Avatar({ name, avatar, size = 'sm' }: AvatarProps) {
  const src = avatarSrc(avatar);
  const classes = `${styles.avatar} ${styles[size]} ${src ? styles.picture : ''}`;

  return (
    // Only a picture has an address, so there is an avatar where src is set
    <span
      className={classes}
      style={{ '--tone': `var(--accent-${avatarTone(name)})` }}
      aria-hidden="true"
      data-avatar={src ? avatar!.type : 'initial'}
    >
      {src ? <img src={src} alt="" className={styles.image} draggable="false" /> : initialOf(name)}
    </span>
  );
}
