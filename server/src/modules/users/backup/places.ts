import type { Types } from "mongoose";
import Category, { type CategoryDoc } from "../../categories/Category.ts";
import Goal from "../../savings/Goal.ts";
import Transaction from "../../transactions/Transaction.ts";
import Transfer from "../../wallets/Transfer.ts";
import Wallet, { type WalletDoc } from "../../wallets/Wallet.ts";
import type { Backup } from "./backupSchema.ts";
import { newIdIn } from "./ids.ts";

// Where the transactions of a backup go: for each category and each wallet of the file, the one of the account that is the same, or a
// new one. Every account has some from the start, and two with the same name are not allowed.

export type Places = Map<string, Types.ObjectId>;
interface Placed {
  places: Places;
  added: number;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// "Travel 2" when there is another "Travel" that works differently
function freeName(name: string, taken: readonly { name: string }[], most: number) {
  const isFree = (wish: string) => !taken.some((other) => same(other.name, wish));
  if (isFree(name)) return name;
  for (let number = 2; ; number += 1) {
    const wish = `${name.slice(0, most - 4)} ${number}`;
    if (isFree(wish)) return wish;
  }
}

type FileCategory = Backup["categories"][number];
const isSame = (own: CategoryDoc, { type, debtKind, system, name }: FileCategory) =>
  own.type === type && (own.debtKind ?? null) === (debtKind ?? null) && (system && own.system ? true : same(own.name, name));

export async function placeCategories(userId: string, { categories }: Backup): Promise<Placed> {
  const newId = newIdIn(userId);
  const own = await Category.find({ userId });
  const places: Places = new Map();
  let added = 0;
  // The system ones first: another one with the same name must not take their place
  for (const category of [...categories].sort((a, b) => Number(b.system) - Number(a.system))) {
    const known = own.find(({ id }) => id === category._id || id === newId(category._id)) ?? own.find((one) => isSame(one, category));
    if (known) {
      places.set(category._id, known._id);
      continue;
    }
    const { type, debtKind = null, color, icon = null } = category;
    const system = category.system && !own.some((one) => one.system && one.type === type && (one.debtKind ?? null) === debtKind);
    const name = freeName(category.name, own.filter((one) => one.type === type), 30);
    const made = await Category.create({ _id: newId(category._id), userId, name, type, debtKind, system, color, icon });
    own.push(made);
    places.set(category._id, made._id);
    added += 1;
  }
  return { places, added };
}

// Nothing has gone through it yet, like the Cash wallet of a new account
async function isUntouched(userId: string, { _id: walletId, initialBalance }: WalletDoc) {
  const uses = [
    await Transaction.exists({ userId, walletId }),
    await Transfer.exists({ userId, $or: [{ fromWalletId: walletId }, { toWalletId: walletId }] }),
    await Goal.exists({ userId, "contributions.walletId": walletId }),
  ];
  return initialBalance === 0 && !uses.some(Boolean);
}

export async function placeWallets(userId: string, { wallets }: Backup): Promise<Placed> {
  const newId = newIdIn(userId);
  const own = await Wallet.find({ userId });
  const places: Places = new Map();
  let added = 0;
  for (const { _id, createdAt: _made, isDefault, ...fields } of [...wallets].sort((a, b) => Number(b.isDefault) - Number(a.isDefault))) {
    const known = own.find(({ id }) => id === _id || id === newId(_id));
    const usual = own.find((one) => one.isDefault);
    // An empty wallet of the account becomes the one of the file: it has the same name, or both are the default one
    const alike = known ?? own.find(({ name }) => same(name, fields.name)) ?? (isDefault ? usual : undefined);
    if (known || (alike && same(alike.name, fields.name) && !(await isUntouched(userId, alike)))) {
      places.set(_id, alike!._id);
      continue;
    }
    if (alike && (await isUntouched(userId, alike))) {
      await alike.set({ ...fields, archived: alike.isDefault ? false : fields.archived }).save();
      places.set(_id, alike._id);
      added += 1;
      continue;
    }
    const made = await Wallet.create({ ...fields, _id: newId(_id), userId, name: freeName(fields.name, own, 30), isDefault: isDefault && !usual });
    own.push(made);
    places.set(_id, made._id);
    added += 1;
  }
  return { places, added };
}
