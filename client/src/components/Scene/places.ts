import type { Daylight } from '../../utils/daylight.ts';

// The corners of one valley, each at four hours of the day: src/assets/app/scenes. "full" fills the window, behind the forms.
const files = import.meta.glob<string>('../../assets/app/scenes/*.webp', { eager: true, query: '?url', import: 'default' });

export type Place = 'valley' | 'village' | 'fields' | 'hills' | 'slope' | 'summit' | 'full';

export const scenePicture = (place: Place, light: Daylight, tall: boolean) =>
  files[`../../assets/app/scenes/${place === 'full' ? `full-${tall ? 'tall' : 'wide'}` : place}-${light}.webp`]!;

// Which corner a page of the app looks at
const PLACES: Record<string, Place> = {
  '': 'valley',
  transactions: 'village',
  savings: 'fields',
  debts: 'hills',
  budgets: 'slope',
  reports: 'summit',
  wallets: 'fields',
  categories: 'village',
  recurring: 'slope',
  notifications: 'hills',
  settings: 'summit',
  admin: 'summit',
};
export const placeOf = (pathname: string): Place => PLACES[pathname.split('/')[1] ?? ''] ?? 'slope';
