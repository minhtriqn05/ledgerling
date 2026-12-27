import { formatMoney, type Language } from "../../core/languages.ts";

// The note of a savings line, in the language of the user: "Tiết kiệm 2.000.000đ cho Macbook" when money is set aside
// for a goal, "Rút 500.000đ từ Macbook" when it is taken back. The user's own note follows after " · ".
const TEMPLATES: Record<Language, { deposit: string; withdrawal: string }> = {
  en: { deposit: "Saved {amount} for {goal}", withdrawal: "Took {amount} out of {goal}" },
  vi: { deposit: "Tiết kiệm {amount} cho {goal}", withdrawal: "Rút {amount} từ {goal}" },
  fr: { deposit: "Épargne de {amount} pour {goal}", withdrawal: "Retrait de {amount} de {goal}" },
  de: { deposit: "{amount} gespart für {goal}", withdrawal: "{amount} aus {goal} entnommen" },
  es: { deposit: "Ahorro de {amount} para {goal}", withdrawal: "Retiro de {amount} de {goal}" },
  "zh-CN": { deposit: "为{goal}储蓄{amount}", withdrawal: "从{goal}取出{amount}" },
  ja: { deposit: "{goal}に{amount}を貯金", withdrawal: "{goal}から{amount}を引き出し" },
  ko: { deposit: "{goal}에 {amount} 저축", withdrawal: "{goal}에서 {amount} 인출" },
};

// The longest note a transaction can have
const NOTE_MAX = 200;

// amount > 0 for a deposit, < 0 for a withdrawal. The replacements are functions, so a "$" in a goal name stays as it is.
export function savingNote({ amount, goalName, language, note }: { amount: number; goalName: string; language: Language; note?: string }) {
  const { deposit, withdrawal } = TEMPLATES[language];
  const text = (amount > 0 ? deposit : withdrawal)
    .replace("{amount}", () => formatMoney(Math.abs(amount), language))
    .replace("{goal}", () => goalName);
  return (note ? `${text} · ${note}` : text).slice(0, NOTE_MAX);
}
