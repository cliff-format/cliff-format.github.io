import { canonicalId, type CliffDocument } from "@cliff-format/core";
import { createI18n } from "@cliff-format/i18n";
import { DEFAULT_LOCALE, fallbackLocale as fallback, LOCALES, type Locale } from "./locales.ts";

export const CLANS = ["site", "home", "film", "search", "docs", "api", "blog", "ui"] as const;

type Key = { namespace: string; clan: string; group: string; id: string };

export function createSiteCatalog(documents: CliffDocument[]) {
  const files = new Map<string, CliffDocument>();
  const keys = new Map<string, Key | null>();
  for (const doc of documents) {
    const { namespace, clan, targetLanguage, sourceLanguage, format } = doc.header;
    const path = targetLanguage + "/" + clan + ".cliff";
    if (files.has(path)) throw new Error("Duplicate catalog " + path);
    if (namespace !== "cliff" || sourceLanguage !== DEFAULT_LOCALE ||
        doc.specVersion !== "1.2" || format !== "mf2") throw new Error("Invalid site catalog header in " + path);
    files.set(path, doc);
    if (targetLanguage !== DEFAULT_LOCALE) continue;
    for (const group of doc.groups) {
      for (const { id } of group.entries) {
        const key = { namespace, clan, group: group.path, id };
        const full = canonicalId(namespace, clan, group.path, id);
        if (keys.has(full)) throw new Error("Duplicate translation " + full);
        keys.set(full, key);
        // Short IDs are convenient in templates only when they identify one entry.
        keys.set(id, keys.has(id) ? null : key);
      }
    }
  }

  const byLocale = new Map(LOCALES.map(locale => [locale, CLANS.map(clan => {
    const path = locale + "/" + clan + ".cliff";
    const doc = files.get(path);
    if (!doc) throw new Error("Missing src/locales/" + path);
    return doc;
  })]));
  if (files.size !== CLANS.length * LOCALES.length) throw new Error("Unexpected site catalog");

  const catalogs = new Map<Locale, ReturnType<typeof createI18n>>();
  function catalog(locale: Locale) {
    let instance = catalogs.get(locale);
    if (!instance) {
      const fallbackLocale = fallback(locale);
      const resources = byLocale.get(locale)!;
      instance = createI18n({
        locale, fallbackLocale, missing: "throw",
        resources: locale === fallbackLocale ? resources : resources.concat(byLocale.get(fallbackLocale)!),
      });
      catalogs.set(locale, instance);
    }
    return instance;
  }

  function message(locale: Locale, key: string) {
    const scope = keys.get(key);
    if (scope === null) throw new Error("Use a canonical ID for ambiguous translation " + key);
    if (!scope) throw new Error("Unknown translation " + key);
    return catalog(locale).scope(scope).t(scope.id);
  }

  function t(locale: Locale, key: string, params?: Record<string, unknown>) {
    return message(locale, key).render(params);
  }

  return { catalog, message, t };
}
