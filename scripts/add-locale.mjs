// Import MF2 translations by canonical ID or unique short ID.
// Usage: node scripts/add-locale.mjs <locale> <map.json> [locale-directory]
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { canonicalId } from "@cliff-format/core";
import { DEFAULT_LOCALE } from "../src/lib/locales.ts";
import { exportCatalogs, localeRoot, readCatalogs } from "./catalogs.mjs";

const [locale, mapPath, dir = localeRoot] = process.argv.slice(2);
if (!locale || !mapPath || Intl.getCanonicalLocales(locale)[0] !== locale || locale === DEFAULT_LOCALE) {
  throw new Error("Usage: node scripts/add-locale.mjs <target-locale> <map.json>");
}

const changes = new Map(Object.entries(JSON.parse(readFileSync(mapPath, "utf8"))));
const documents = readCatalogs(dir, [DEFAULT_LOCALE]);
const current = existsSync(join(dir, locale)) ? readCatalogs(dir, [locale]) : [];
const previous = new Map();
const counts = new Map();

function eachEntry(docs, visit) {
  for (const doc of docs) {
    const { namespace, clan } = doc.header;
    for (const group of doc.groups) for (const entry of group.entries) {
      visit(canonicalId(namespace, clan, group.path, entry.id), entry);
    }
  }
}

eachEntry(current, (id, entry) => previous.set(id, entry));
eachEntry(documents, (_, entry) => counts.set(entry.id, (counts.get(entry.id) ?? 0) + 1));
for (const doc of documents) doc.header.targetLanguage = locale;

let pending = 0;
eachEntry(documents, (id, entry) => {
  const key = changes.has(id) ? id : entry.id;
  const old = previous.get(id);
  if (changes.has(key)) {
    if (key !== id && counts.get(key) > 1) throw new Error("Ambiguous short ID " + key);
    const target = changes.get(key);
    if (typeof target !== "string") throw new Error("Expected an MF2 string for " + key);
    entry.target = target;
    entry.status = "translated";
    changes.delete(key);
  } else if (old) {
    if (old.source !== entry.source && old.target !== undefined) throw new Error("Update the translation for " + id);
    Object.assign(entry, old, { source: entry.source });
  }
  if (entry.target === undefined) pending++;
});

if (changes.size) throw new Error("Unknown translation keys: " + [...changes.keys()].join(", "));
if (locale === "en-US" && pending) throw new Error("English fallback must cover every source entry");
const files = exportCatalogs(documents, dir);
console.log(locale, files.length, "clans,", pending, "pending translations");
