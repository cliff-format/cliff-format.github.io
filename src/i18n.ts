import { parse } from "@cliff-format/core";
import { resources } from "virtual:cliff";
import { createSiteCatalog } from "./lib/catalog";
import { DEFAULT_LOCALE, LOCALES, LOCALE_PREFIX, type Locale } from "./lib/locales";
export * from "./lib/locales";

export const { t, message } = createSiteCatalog(resources.map(text => parse(text)));

// Each static page can suggest any supported language. Render these labels
// once per catalog load so documentation pages share the same payload.
export const languageSuggestions = Object.fromEntries(LOCALES.map(code => [code, {
  title: t(code, "lang-switch"),
  message: t(code, "lang-available"),
  accept: t(code, "lang-accept"),
  keep: t(code, "lang-keep"),
  close: t(code, "ui-close"),
}]));
export const languageSuggestionsJson = JSON.stringify(languageSuggestions);

function pathLocale(path: string): Locale {
  return localeFromPrefix(path.split("/", 2)[1]) ?? DEFAULT_LOCALE;
}

export function pageLocale(url: URL): Locale {
  return pathLocale(url.pathname);
}

export function localize(locale: Locale, path: string): string {
  const relative = path.startsWith("/") ? path.slice(localePath(pathLocale(path)).length) : path;
  if (relative === "404/" || relative === "404.html") return locale === DEFAULT_LOCALE ? "/404.html" : localePath(locale) + "404/";
  return localePath(locale) + relative;
}

// Use the language of the resolved text for pronunciation and layout,
// including when an untranslated entry falls back to another catalog.
export function messageLanguage(locale: Locale, id: string) {
  return message(locale, id).meta().targetLanguage;
}

export function localePath(locale: Locale): string {
  const prefix = LOCALE_PREFIX[locale];
  return prefix.length === 0 ? "/" : `/${prefix}/`;
}

/** Resolve a route prefix such as "en" back to a locale. */
export function localeFromPrefix(prefix: string): Locale | undefined {
  return LOCALES.find((locale) => LOCALE_PREFIX[locale] === prefix);
}
