import { listCategories } from "./categoryService.js";
import { listTags } from "./tagService.js";
import { listTemplates } from "./templateService.js";
import { listWallets } from "./walletService.js";

// The lists that fill the choices of a form or a filter
const LISTS = {
  categories: (userId) => listCategories(userId, {}),
  wallets: (userId) => listWallets(userId),
  templates: listTemplates,
  tags: listTags,
};
export const LOOKUP_NAMES = Object.keys(LISTS);

// Several of them with one request, each exactly the answer of its own route: { categories: [...], wallets: [...] }
export async function getLookups(userId, names) {
  const lists = await Promise.all(names.map((name) => LISTS[name](userId)));
  return Object.fromEntries(names.map((name, i) => [name, lists[i]]));
}
