import { formatMoney, formatMonth, formatPercent, type Language } from "../../core/languages.ts";
// Written by npm run docs:sync from the texts of the app (client/src/locales), so a phone says the same as the page
import TEXTS from "./texts.json" with { type: "json" };

// The words of a message, in the language of the device. The app works them out in the same way (client/src/utils/notifications.ts).

interface Stored {
  type: string;
  title: string;
  message: string;
  params?: unknown;
}
interface Text {
  title: string;
  body: string;
}
type Params = Record<string, unknown>;
type Words = Record<string, Record<string, string>>;

const MONEY = ["spent", "amount", "target", "total", "available", "difference"];

function valuesOf(params: Params, language: Language): Record<string, string> {
  const values: Params = {
    ...params,
    category: params.categoryName ?? params.topCategory,
    goal: params.goalName,
    target: params.targetAmount,
  };
  const written = Object.entries(values).map(([name, value]) => {
    if (typeof value === "number" && MONEY.includes(name)) return [name, formatMoney(value, language)];
    if (name === "percent") return [name, formatPercent(value as number, language)];
    if (name === "month") return [name, formatMonth(value as string, language)];
    return [name, String(value ?? "")];
  });
  return Object.fromEntries(written) as Record<string, string>;
}

// Which of the messages of its type fits: "message" for most of them
function messageKeys({ count, which }: Params, language: Language): string[] {
  if (typeof which === "string") return [`message_${which}`, "message"];
  if (count === 0) return ["messageEmpty"];
  return count === undefined ? ["message"] : [`message_${new Intl.PluralRules(language).select(count as number)}`, "message_other", "message"];
}

const withCapital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function write(words: Record<string, string>, params: Params, language: Language): Text | null {
  const values = valuesOf(params, language);
  const fill = (template: string) => withCapital(template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => values[name] ?? ""));
  const title = words[`title_${String(params.which)}`] ?? words.title;
  const message = messageKeys(params, language).map((key) => words[key]).find((text) => text !== undefined);
  return title === undefined || message === undefined ? null : { title: fill(title), body: fill(message) };
}

const wordsOf = (type: string, language: Language) => (TEXTS as Record<Language, Words>)[language][type];

// What an admin wrote is sent as it was written
export function textOf({ type, title, message, params }: Stored, language: Language): Text {
  const words = wordsOf(type, language);
  return (words && write(words, (params ?? {}) as Params, language)) ?? { title, body: message };
}

export const testText = (language: Language): Text => write(wordsOf("test", language)!, {}, language)!;
