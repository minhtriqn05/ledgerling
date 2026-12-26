// The languages the app is translated into (same codes as client/src/i18n/languages.js).
// A user can save one of them as a preference, so signing in on another device shows the app in that language.
export const LANGUAGE_CODES = ["en", "vi", "fr", "de", "es", "zh-CN", "ja", "ko"];

// The language of the app when nothing else names one (like the client)
export const DEFAULT_LANGUAGE = "en";

// The locale Intl formats numbers with, per language (the same as the client)
const INTL_LOCALES = {
  en: "en-GB",
  vi: "vi-VN",
  fr: "fr-FR",
  de: "de-DE",
  es: "es-ES",
  "zh-CN": "zh-CN",
  ja: "ja-JP",
  ko: "ko-KR",
};

export function isLanguage(value) {
  return LANGUAGE_CODES.includes(value);
}

// The language the app is showing on the device that sent the request: the client sends it in the X-Language header.
// null when the header is missing or is not one of our languages (Postman, Swagger, the tests).
export function headerLanguage(req) {
  const value = req.get("X-Language");
  return isLanguage(value) ? value : null;
}

// Between a number and ₫, so the unit never wraps away from its number (the client does the same)
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const numberFormats = new Map();

// 2000000 -> "2.000.000đ" in Vietnamese, "2,000,000 ₫" in English: the same format as the client
export function formatMoney(amount, language) {
  const locale = INTL_LOCALES[language] ?? INTL_LOCALES[DEFAULT_LANGUAGE];
  if (!numberFormats.has(locale)) numberFormats.set(locale, new Intl.NumberFormat(locale));
  const number = numberFormats.get(locale).format(amount);
  return language === "vi" ? `${number}đ` : `${number}${NO_BREAK_SPACE}₫`;
}
