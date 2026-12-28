// The avatar of somebody who has picked none: the first letter of the name on one of the eight colors
const TONES = 8;

// "nguyễn minh trí" -> "N". A name without letters (or an empty one) gives "?".
export function initialOf(name?: string | null) {
  const first = Array.from(String(name ?? '').trim())[0];
  return first ? first.toUpperCase() : '?';
}

// The same name always gets the same color: the number of a --letter-* of parts.css
export function avatarTone(name?: string | null) {
  const text = String(name ?? '').trim().toLowerCase();
  let sum = 0;
  for (const character of text) sum += character.codePointAt(0) ?? 0;
  return (sum % TONES) + 1;
}
