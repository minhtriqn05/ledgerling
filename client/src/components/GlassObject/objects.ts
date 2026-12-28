// The glass things of the pages, each with its own shadow: src/assets/app/objects
const files = import.meta.glob<string>('../../assets/app/objects/*.webp', { eager: true, query: '?url', import: 'default' });

export const OBJECT_NAMES = [
  'coin', 'arrows', 'piggy', 'rings', 'jar', 'bars', 'wallet', 'tiles', 'loop', 'bell', 'gear', 'key', 'shield', 'search', 'compass',
] as const;
export type ObjectName = (typeof OBJECT_NAMES)[number];

export const objectPicture = (name: ObjectName) => files[`../../assets/app/objects/${name}.webp`];
export const shadowPicture = (name: ObjectName) => files[`../../assets/app/objects/${name}-shadow.webp`];
export const isObject = (name: string): name is ObjectName => (OBJECT_NAMES as readonly string[]).includes(name);
