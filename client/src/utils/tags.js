// What the API accepts as tags (server/src/utils/validation.js): at most 5 for one transaction, each of 1 to 20 small
// letters, digits and "-"
export const MAX_TAGS = 5;
export const isTag = (text) => /^[a-z0-9-]{1,20}$/.test(text);
