import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "@cliff-format/core";
import { createI18n } from "@cliff-format/i18n";
import { CLANS } from "../src/lib/catalog.ts";
import { DEFAULT_LOCALE, LOCALES } from "../src/lib/locales.ts";

export const localeRoot = fileURLToPath(new URL("../src/locales", import.meta.url));

export function readCatalogs(dir = localeRoot, locales = LOCALES) {
  return locales.flatMap(locale => {
    const folder = join(dir, locale);
    const names = readdirSync(folder).filter(name => name.endsWith(".cliff"));
    const expected = CLANS.map(clan => clan + ".cliff");
    const unexpected = names.filter(name => !expected.includes(name));
    if (unexpected.length) throw new Error("Unexpected files in " + folder + ": " + unexpected.join(", "));
    return expected.map(name => {
      const file = join(folder, name);
      const doc = parse(readFileSync(file, "utf8"));
      if (doc.header.targetLanguage !== locale || doc.header.clan + ".cliff" !== name) {
        throw new Error("CLIFF header does not match " + file);
      }
      return doc;
    });
  });
}

// The SDK determines both the output paths and the serialized contents.
export function exportCatalogs(documents, dir = localeRoot) {
  for (const doc of documents) {
    if (doc.header.targetLanguage !== DEFAULT_LOCALE) continue;
    for (const group of doc.groups) for (const entry of group.entries) {
      if (entry.target === undefined) continue;
      if (entry.target !== entry.source) throw new Error("Conflicting source translation: " + entry.id);
      delete entry.target;
      entry.status = "initial";
    }
  }
  const app = createI18n({ locale: DEFAULT_LOCALE, resources: documents });
  const files = app.files({ layout: "folder" });
  for (const { filePath, text } of files) {
    const file = join(dir, filePath);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text, "utf8");
  }
  return files;
}
