import type { Language } from "../../core/languages.ts";
import type { DebtKind } from "../debts/debtKinds.ts";
import type { CategoryFields } from "./Category.ts";

export interface DefaultCategory {
  key: string;
  type: CategoryFields["type"];
  debtKind?: DebtKind;
  system?: true;
  color: string;
  icon: string;
  names: Record<Language, string>;
}

// The categories every account starts with, named in the language of the app at sign-up (Vietnamese for a person who
// uses the app in Vietnamese). Colors are the 8 presets of docs/ui-style.md, icons come from categoryIcons.ts.
// `key` only names a default inside the code (the demo data, the tests); it is not stored.
// The four debt categories and the savings category are "system" categories: the debt and savings rules depend on
// them, so they cannot be deleted (the debt ones can be renamed). The savings category is never listed: it only
// labels the lines that money set aside for a savings goal creates in the expenses.
export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = [
  // Expense
  {
    key: "food", type: "expense", color: "#F07D62", icon: "utensils",
    names: { en: "Food", vi: "Ăn uống", fr: "Alimentation", de: "Essen & Trinken", es: "Comida", "zh-CN": "餐饮", ja: "食費", ko: "식비" },
  },
  {
    key: "clothing", type: "expense", color: "#7D8CE8", icon: "shirt",
    names: { en: "Clothing", vi: "Trang phục", fr: "Vêtements", de: "Kleidung", es: "Ropa", "zh-CN": "服饰", ja: "衣服", ko: "의류" },
  },
  {
    key: "occasions", type: "expense", color: "#F19A52", icon: "gift",
    names: {
      en: "Weddings & funerals", vi: "Hiếu hỉ", fr: "Mariages et deuils", de: "Hochzeiten & Trauerfälle",
      es: "Bodas y funerales", "zh-CN": "婚丧礼金", ja: "冠婚葬祭", ko: "경조사",
    },
  },
  {
    key: "health", type: "expense", color: "#3DB383", icon: "heart-pulse",
    names: { en: "Health", vi: "Sức khoẻ", fr: "Santé", de: "Gesundheit", es: "Salud", "zh-CN": "医疗健康", ja: "健康", ko: "건강" },
  },
  {
    key: "home", type: "expense", color: "#5D7FD8", icon: "house",
    names: { en: "Home", vi: "Nhà cửa", fr: "Logement", de: "Wohnen", es: "Hogar", "zh-CN": "住房", ja: "住まい", ko: "주거" },
  },
  {
    key: "leisure", type: "expense", color: "#22ADA3", icon: "clapperboard",
    names: { en: "Entertainment", vi: "Hưởng thụ", fr: "Loisirs", de: "Freizeit", es: "Ocio", "zh-CN": "休闲娱乐", ja: "娯楽", ko: "여가" },
  },
  {
    key: "growth", type: "expense", color: "#4A9FE3", icon: "graduation-cap",
    names: {
      en: "Self-improvement", vi: "Phát triển bản thân", fr: "Développement personnel", de: "Weiterbildung",
      es: "Desarrollo personal", "zh-CN": "自我提升", ja: "自己投資", ko: "자기계발",
    },
  },
  {
    key: "bank", type: "expense", color: "#94C24F", icon: "landmark",
    names: { en: "Bank", vi: "Ngân hàng", fr: "Banque", de: "Bank", es: "Banco", "zh-CN": "银行", ja: "銀行", ko: "은행" },
  },
  {
    key: "otherExpense", type: "expense", color: "#7D8CE8", icon: "tag",
    names: { en: "Other", vi: "Khác", fr: "Autre", de: "Sonstiges", es: "Otros", "zh-CN": "其他", ja: "その他", ko: "기타" },
  },
  // Income
  {
    key: "salary", type: "income", color: "#3DB383", icon: "banknote",
    names: { en: "Salary", vi: "Lương", fr: "Salaire", de: "Gehalt", es: "Salario", "zh-CN": "工资", ja: "給料", ko: "급여" },
  },
  {
    key: "bonus", type: "income", color: "#F19A52", icon: "trending-up",
    names: { en: "Bonus", vi: "Thưởng", fr: "Prime", de: "Bonus", es: "Bonificación", "zh-CN": "奖金", ja: "ボーナス", ko: "보너스" },
  },
  {
    key: "gifts", type: "income", color: "#F07D62", icon: "gift",
    names: {
      en: "Gifts", vi: "Được tặng", fr: "Cadeaux reçus", de: "Geschenke", es: "Regalos recibidos",
      "zh-CN": "收到的礼金", ja: "もらったお金", ko: "선물 받은 돈",
    },
  },
  {
    key: "interest", type: "income", color: "#4A9FE3", icon: "coins",
    names: { en: "Interest", vi: "Tiền lãi", fr: "Intérêts", de: "Zinsen", es: "Intereses", "zh-CN": "利息", ja: "利息", ko: "이자" },
  },
  {
    key: "savingsInterest", type: "income", color: "#22ADA3", icon: "piggy-bank",
    names: {
      en: "Savings interest", vi: "Lãi tiết kiệm", fr: "Intérêts d'épargne", de: "Sparzinsen", es: "Intereses de ahorro",
      "zh-CN": "储蓄利息", ja: "預金利息", ko: "예금 이자",
    },
  },
  {
    key: "otherIncome", type: "income", color: "#5D7FD8", icon: "wallet",
    names: {
      en: "Other Income", vi: "Khác", fr: "Autres revenus", de: "Sonstige Einnahmen", es: "Otros ingresos",
      "zh-CN": "其他收入", ja: "その他の収入", ko: "기타 수입",
    },
  },
  // Debt (system: renamed but never deleted)
  {
    key: "lend", type: "debt", debtKind: "lend", system: true, color: "#F19A52", icon: "hand-coins",
    names: { en: "Lend", vi: "Cho vay", fr: "Prêt accordé", de: "Verliehen", es: "Préstamo dado", "zh-CN": "借出", ja: "貸したお金", ko: "빌려준 돈" },
  },
  {
    key: "borrow", type: "debt", debtKind: "borrow", system: true, color: "#4A9FE3", icon: "banknote",
    names: { en: "Borrow", vi: "Đi vay", fr: "Emprunt", de: "Geliehen", es: "Préstamo recibido", "zh-CN": "借入", ja: "借りたお金", ko: "빌린 돈" },
  },
  {
    key: "collect", type: "debt", debtKind: "collect", system: true, color: "#3DB383", icon: "coins",
    names: {
      en: "Collect debt", vi: "Thu nợ", fr: "Remboursement reçu", de: "Rückzahlung erhalten", es: "Cobro de deuda",
      "zh-CN": "收回欠款", ja: "返済を受ける", ko: "빚 회수",
    },
  },
  {
    key: "repay", type: "debt", debtKind: "repay", system: true, color: "#F07D62", icon: "credit-card",
    names: { en: "Repay debt", vi: "Trả nợ", fr: "Remboursement", de: "Rückzahlung", es: "Pago de deuda", "zh-CN": "还款", ja: "返済", ko: "빚 상환" },
  },
  // The hidden category of the savings lines
  {
    key: "saving", type: "saving", system: true, color: "#3DB383", icon: "piggy-bank",
    names: { en: "Savings", vi: "Tiết kiệm", fr: "Épargne", de: "Sparen", es: "Ahorro", "zh-CN": "储蓄", ja: "貯蓄", ko: "저축" },
  },
];

// A default category as a document of this user, named in this language
export function defaultCategoryDoc(definition: DefaultCategory, userId: string, language: Language) {
  const { type, debtKind = null, system = false, color, icon, names } = definition;
  return { userId, name: names[language], type, debtKind, system, color, icon };
}
