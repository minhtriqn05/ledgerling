// What the API accepts as tags (server/src/core/fields.ts): at most 5 for one transaction, each of 1 to 20 small
// letters, digits and "-"
export const MAX_TAGS = 5;
export const isTag = (text: string) => /^[a-z0-9-]{1,20}$/.test(text);
