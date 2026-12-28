import type { Item } from '../../data/patch.ts';

const files = import.meta.glob<string>('../../assets/app/cards/*.webp', { eager: true, query: '?url', import: 'default' });
const PICTURES = Object.values(files);

// The light on the card of a wallet. It comes from the id, so it stays the same when the order of the wallets changes.
export function walletPicture({ _id }: Item) {
  const sum = [..._id].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return PICTURES[sum % PICTURES.length]!;
}
