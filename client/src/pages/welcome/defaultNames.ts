import { CATEGORY_WORDS } from '../../utils/quickAddWords.ts';

// The categories a new account has in a language, for somebody who has no account yet: enough for the reader of Quick add
export const defaultsIn = (language: string) =>
  CATEGORY_WORDS.flatMap(({ type, names }) => (names[language] ? [{ _id: names.en!, type, name: names[language] }] : []));

// 'Food' -> 'Ăn uống'
export const defaultName = (english: string, language: string) =>
  CATEGORY_WORDS.find(({ names }) => names.en === english)?.names[language] ?? english;
