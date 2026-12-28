import type { Avatar as Picture } from '../../api/types.ts';
import { avatarTone, initialOf } from '../../utils/avatar.ts';
import { avatarLook } from '../../utils/avatarAssets.ts';
import styles from './Avatar.module.css';

interface AvatarProps {
  name: string;
  avatar?: Picture | null;
  size?: 'md' | 'lg' | 'fill';
}

// A round avatar. With `avatar` ({ type: 'preset' | 'upload', value } from the user) it shows the picture: a landscape, a glass
// thing, a drawing or the user's own photo, or the first letter of the name on the color that was picked. Without one (or when it is
// not valid) the letter stands on a color that depends on the name.
// size: 'md' (the menu, a list), 'lg' (More) or 'fill' (as wide as what it stands in).
// It is decoration, the name is always written next to it.
export default function Avatar({ name, avatar, size = 'md' }: AvatarProps) {
  const look = avatarLook(avatar);
  const src = look && 'src' in look ? look.src : null;
  const color = look && 'color' in look ? look.color : `var(--letter-${avatarTone(name)})`;

  return (
    <span className={`${styles.avatar} ${styles[size]}`} aria-hidden="true" data-avatar={look ? avatar!.type : 'initial'}>
      {src ? (
        <img src={src} alt="" className={styles.image} data-kind={look!.kind} draggable="false" />
      ) : (
        <span className={styles.letter} style={{ '--tone': color }}>
          {initialOf(name)}
        </span>
      )}
    </span>
  );
}
