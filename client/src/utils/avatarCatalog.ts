// The ready-made avatars in four groups: the landscapes of the savings goals, the glass things, the drawings made for avatars, and the
// first letter of the name on one of eight colors (utils/avatarAssets.ts finds the pictures).
// Only the id is saved in the database. The server keeps the same list in server/src/modules/users/avatars.ts;
// a server test checks that both lists stay the same. The group names are translated under "avatar.groups".
export const AVATAR_GROUPS = {
  scenes: ['beach', 'bay', 'blossom', 'tea', 'snow', 'lavender', 'city', 'autumn', 'aurora', 'pines', 'balloons', 'terraces', 'hillside', 'farmhouse'],
  objects: [
    'coin', 'piggy', 'wallet', 'compass', 'shield', 'bell', 'rings', 'tiles', 'coffee', 'plane', 'sprout', 'star', 'motorbike', 'car', 'bike', 'gamepad-2',
    'music', 'clapperboard', 'book-open', 'graduation-cap', 'dumbbell', 'paw-print', 'luggage', 'house', 'coins', 'apple', 'pizza', 'utensils', 'beer',
    'train-front', 'sofa', 'zap',
  ],
  drawings: [
    'cat', 'dog', 'fox', 'bear', 'panda', 'tiger', 'rabbit', 'penguin', 'dino', 'alien', 'astronaut', 'robot', 'rocket', 'ghost', 'gamepad', 'boba', 'milk',
    'onigiri', 'pancake', 'donut', 'cupcake', 'avocado', 'strawberry', 'mushroom', 'cactus', 'flower', 'tree', 'cloud', 'rainbow', 'sun', 'moon', 'blob',
  ],
  letters: ['letter-1', 'letter-2', 'letter-3', 'letter-4', 'letter-5', 'letter-6', 'letter-7', 'letter-8'],
};

export type AvatarGroup = keyof typeof AVATAR_GROUPS;
export const AVATAR_GROUP_KEYS = Object.keys(AVATAR_GROUPS) as AvatarGroup[];

// The group a preset id belongs to ('drawings' for 'cat'), or null for an unknown id
export function groupOfAvatar(id: string) {
  return AVATAR_GROUP_KEYS.find((group) => AVATAR_GROUPS[group].includes(id)) ?? null;
}
