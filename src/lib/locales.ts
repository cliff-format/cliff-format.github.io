// Autonyms must be available even in a partially translated catalog.
export const LANGUAGE_NAMES = {
  "zh-CN": "中文",
  "en-US": "English",
  "ja-JP": "日本語",
  "ko-KR": "한국어",
  ar: "العربية",
  "es-ES": "Español",
  "fr-FR": "Français",
  "pt-BR": "Português",
  "ru-RU": "Русский",
  "de-DE": "Deutsch",
} as const;

export type Locale = keyof typeof LANGUAGE_NAMES;
export const LOCALES = Object.keys(LANGUAGE_NAMES) as Locale[];
export const DEFAULT_LOCALE = "zh-CN";
export const CONTENT_LOCALES = LOCALES;

export function fallbackLocale(locale: Locale) {
  return locale === DEFAULT_LOCALE ? DEFAULT_LOCALE : "en-US";
}

export function prefixedPaths() {
  return LOCALES.filter(locale => locale !== DEFAULT_LOCALE)
    .map(locale => ({ params: { lang: LOCALE_PREFIX[locale] } }));
}

export async function localizedPaths<T extends { params: object }>(paths: (locale: Locale) => Promise<T[]>) {
  const groups = await Promise.all(LOCALES.filter(locale => locale !== DEFAULT_LOCALE).map(async locale =>
    (await paths(locale)).map(page => ({
      ...page, params: { ...page.params, lang: LOCALE_PREFIX[locale] },
    }))));
  return groups.flat();
}

export const LOCALE_PREFIX = Object.fromEntries(
  LOCALES.map(locale => [locale, locale === DEFAULT_LOCALE ? "" : locale.split("-")[0]]),
) as Record<Locale, string>;

export function localePath(locale: Locale): string {
  const prefix = LOCALE_PREFIX[locale];
  return prefix ? `/${prefix}/` : "/";
}

/** Resolve a route prefix such as "en" back to a locale. */
export function localeFromPrefix(prefix: string): Locale | undefined {
  return LOCALES.find(locale => LOCALE_PREFIX[locale] === prefix);
}

export function pathLocale(path: string): Locale {
  return localeFromPrefix(path.split("/", 2)[1]) ?? DEFAULT_LOCALE;
}
