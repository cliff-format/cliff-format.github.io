import { parse } from "@cliff-format/core";
import { resources } from "virtual:cliff";
import { createSiteCatalog } from "./lib/catalog";
import { DEFAULT_LOCALE, LOCALES, localePath, pathLocale, type Locale } from "./lib/locales";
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
