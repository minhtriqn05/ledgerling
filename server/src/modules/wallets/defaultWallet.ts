import { change } from "../../core/db/change.ts";
import { DEFAULT_LANGUAGE, type Language } from "../../core/languages.ts";
import Wallet, { type WalletDoc } from "./Wallet.ts";

const DEFAULT_WALLET = { type: "cash", color: "#3DB383", isDefault: true } as const;
// Its name in the language of the app at sign-up (the same words as the wallet type "cash" in the client)
const NAMES: Record<Language, string> = {
  en: "Cash", vi: "Tiền mặt", fr: "Espèces", de: "Bargeld", es: "Efectivo", "zh-CN": "现金", ja: "現金", ko: "현금",
};

const findDefault = (userId: string) => Wallet.findOne({ userId, isDefault: true });

// Returns the user's Cash wallet, and creates it the first time: at sign-up, in the language of the app, and on demand for an
// account from before wallets existed. Two requests that arrive together wait for each other (core/db/change.ts), so the second
// one finds the wallet of the first.
export const ensureDefaultWallet = async (userId: string, language: Language = DEFAULT_LANGUAGE): Promise<WalletDoc> =>
  (await findDefault(userId)) ??
  change(userId, async () => (await findDefault(userId)) ?? Wallet.create({ ...DEFAULT_WALLET, name: NAMES[language], userId }));
