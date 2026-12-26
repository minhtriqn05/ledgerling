import Wallet from "../models/Wallet.js";
import { DEFAULT_LANGUAGE } from "../utils/languages.js";
import { DUPLICATE_KEY } from "../utils/mongoErrors.js";

const DEFAULT_WALLET = { type: "cash", color: "#3DB383", isDefault: true };
// Its name in the language of the app at sign-up (the same words as the wallet type "cash" in the client)
const NAMES = {
  en: "Cash", vi: "Tiền mặt", fr: "Espèces", de: "Bargeld", es: "Efectivo", "zh-CN": "现金", ja: "現金", ko: "현금",
};

// Returns the user's Cash wallet, and creates it the first time: at sign-up, in the language of the app, and on demand
// for an account from before wallets existed. Safe to call many times at once: the unique index refuses the second one,
// and that request then reads the wallet the first one made.
export async function ensureDefaultWallet(userId, language = DEFAULT_LANGUAGE) {
  const wallet = await Wallet.findOne({ userId, isDefault: true });
  if (wallet) return wallet;
  try {
    return await Wallet.create({ ...DEFAULT_WALLET, name: NAMES[language] ?? NAMES[DEFAULT_LANGUAGE], userId });
  } catch (err) {
    if (err.code !== DUPLICATE_KEY) throw err;
    return Wallet.findOne({ userId, isDefault: true });
  }
}
