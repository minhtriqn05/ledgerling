import type { Avatar } from '../api/types.ts';
import { objectPicture, isObject } from '../components/GlassObject/objects.ts';
import { categoryPicture } from '../components/CategoryMark/pictures.ts';
import { fundPicture } from '../components/FundScene/pictures.ts';
import { groupOfAvatar } from './avatarCatalog.ts';
import type { GoalScene } from './goalScenes.ts';

// The 32 drawings (assets/avatars/<id>.svg). Vite turns each file into an address, so a drawing is only downloaded
// when it is shown. no-inline: small files would otherwise be written into the main file of the build, all 32 of them.
const files = import.meta.glob<string>('../assets/avatars/*.svg', { eager: true, query: '?no-inline', import: 'default' });

// The address of the picture of a ready-made avatar, or null for a letter and for an id that does not exist.
// A thing is one of the glass objects of the pages, or else the picture of a category.
export function presetAvatarUrl(id: string) {
  switch (groupOfAvatar(id)) {
    case 'scenes':
      return fundPicture(id as GoalScene, 'small');
    case 'objects':
      return isObject(id) ? objectPicture(id)! : categoryPicture(id);
    case 'drawings':
      return files[`../assets/avatars/${id}.svg`] ?? null;
    default:
      return null;
  }
}

// What an uploaded photo must look like before it goes into an <img> (the server checks it too)
const PHOTO_DATA_URL = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;

// How a user's avatar { type, value } is drawn: a picture with its address (kind: how it fills the circle), a letter on the color
// of its name, or null when there is none
export function avatarLook(avatar?: Avatar | null) {
  if (avatar?.type === 'upload') return PHOTO_DATA_URL.test(avatar.value) ? { kind: 'photo' as const, src: avatar.value } : null;
  if (avatar?.type !== 'preset') return null;
  const kind = groupOfAvatar(avatar.value);
  if (kind === 'letters') return { kind, color: `var(--${avatar.value})` };
  const src = presetAvatarUrl(avatar.value);
  return kind && src ? { kind, src } : null;
}
