import type { Request } from "express";

// The languages the app is translated into (same codes as client/src/i18n/languages.ts), each with the locale Intl formats
// its numbers with. A user can save one of them, so signing in on another device shows the app in that language.
const INTL_LOCALES = {
  en: "en-GB",
  vi: "vi-VN",
  fr: "fr-FR",
  de: "de-DE",
  es: "es-ES",
  "zh-CN": "zh-CN",
  ja: "ja-JP",
  ko: "ko-KR",
} as const;

export type Language = keyof typeof INTL_LOCALES;
export const LANGUAGE_CODES = Object.keys(INTL_LOCALES) as [Language, ...Language[]];

// The language of the app when nothing else names one (like the client)
export const DEFAULT_LANGUAGE: Language = "en";

export const isLanguage = (value: unknown): value is Language => LANGUAGE_CODES.includes(value as Language);

// The language the app is showing on the device that sent the request: the client sends it in the X-Language header.
// null when the header is missing or is not one of our languages (Postman, Swagger, the tests).
export function headerLanguage(req: Request): Language | null {
  const value = req.get("X-Language");
  return isLanguage(value) ? value : null;
}

const formatIn = <Format>(make: (locale: string) => Format) => {
  const made = new Map<Language, Format>();
  return (language: Language) => made.get(language) ?? made.set(language, make(INTL_LOCALES[language])).get(language)!;
};

// Between a number and ₫, so the unit never wraps away from its number (the client does the same)
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const numberFormat = formatIn((locale) => new Intl.NumberFormat(locale));
const percentFormat = formatIn((locale) => new Intl.NumberFormat(locale, { style: "percent" }));
const monthFormat = formatIn((locale) => new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }));

// 2000000 -> "2.000.000đ" in Vietnamese, "2,000,000 ₫" in English: the same format as the client
export function formatMoney(amount: number, language: Language): string {
  const number = numberFormat(language).format(amount);
  return language === "vi" ? `${number}đ` : `${number}${NO_BREAK_SPACE}₫`;
}

// 82 -> "82%", "2026-12" -> "December 2026"
export const formatPercent = (percent: number, language: Language) => percentFormat(language).format(percent / 100);
export const formatMonth = (month: string, language: Language) => monthFormat(language).format(new Date(`${month}-01T00:00:00Z`));
