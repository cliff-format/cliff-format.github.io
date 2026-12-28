// Check the exported catalogs and exercise the same lookup path as Astro.
// Usage: node scripts/check-locales.mjs [locale-directory]
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { canonicalId, resolveEntry, validateDocument } from "@cliff-format/core";
import { createI18n } from "@cliff-format/i18n";
import { CLANS, createSiteCatalog } from "../src/lib/catalog.ts";
import { DEFAULT_LOCALE, LOCALES, fallbackLocale } from "../src/lib/locales.ts";
import { localeRoot, readCatalogs } from "./catalogs.mjs";

const dir = process.argv[2] ?? localeRoot;
const documents = readCatalogs(dir);
const exported = createI18n({ locale: DEFAULT_LOCALE, resources: documents }).files({ layout: "folder" });
for (const { filePath, text } of exported) {
  const saved = readFileSync(join(dir, filePath), "utf8").replaceAll("\r\n", "\n");
  assert.equal(saved, text, "Re-export " + filePath + " with cliff-js");
}
const { catalog, message, t } = createSiteCatalog(documents);
const sources = new Map();
const samples = {
  "api-link": { name: "language" },
  "api-section-packages": { scope: "@cliff-format" },
  "api-title": { symbol: "parse", kind: "Function" },
  "api-total": { total: 13 },
  "blog-posts": { count: 2 },
  "cta-body": { version: "1.2" },
  "docs-heading": { version: "1.1", section: "Python" },
  "docs-minutes": { minutes: 3 },
  "docs-search-sdk": { sdk: ".NET" },
  "docs-updated": { date: "2026-12-28" },
  "docs-version-label": { version: "1.2", state: "Current" },
  "features-tokens-body": { saving: 5254 },
  "features-tokens-tag": { tokens: 47375 },
  "features-typed-body": { type: "type", status: "status" },
  "footer-legal": { year: "2026" },
  "footer-spec": { version: "1.2" },
  "footer-spec-short": { version: "1.2" },
  "hero-announce": { version: "1.2" },
  "hero-proof-version": { version: "1.2" },
  "metrics-compare": { files: 16, entries: 392, cliff: 47375, po: 61484 },
  "metrics-proof": { facts: 2464, declarations: 20 },
  "search-scope": { section: "Python", version: "1.2" },
  "ui-copy-icon": { icon: "book" },
  "ui-hide": { label: "Password" },
  "ui-show": { label: "Password" },
};

for (const doc of documents.filter(d => d.header.targetLanguage === DEFAULT_LOCALE)) {
  for (const group of doc.groups) for (const entry of group.entries) {
    const { namespace, clan } = doc.header;
    sources.set(canonicalId(namespace, clan, group.path, entry.id), entry.source);
  }
}

for (const locale of LOCALES) {
  const seen = new Set();
  let missing = 0;
  for (const doc of documents.filter(d => d.header.targetLanguage === locale)) {
    const { namespace, clan } = doc.header;
    const file = locale + "/" + clan + ".cliff";
    const issues = validateDocument(doc, { checkWidth: true, checkLayout: true, style: true });
    assert.deepEqual(issues, [], file + " " + JSON.stringify(issues));
    for (const group of doc.groups) for (const entry of group.entries) {
      const id = canonicalId(namespace, clan, group.path, entry.id);
      const label = file + " " + id;
      assert.equal(entry.source, sources.get(id), label + " has a missing or stale source");
      assert.equal(resolveEntry(doc, group, entry).format, "mf2", label);
      assert.equal(entry.target === undefined, entry.status === "initial", label);
      if (locale === DEFAULT_LOCALE) assert.equal(entry.target, undefined, label);
      if (locale !== DEFAULT_LOCALE) assert.notEqual(entry.target, undefined, label);
      seen.add(id);

      const params = samples[entry.id];
      const rendered = message(locale, id);
      const text = rendered.render(params);
      assert.equal(t(locale, entry.id, params), text, label + " short ID");
      const language = entry.target === undefined ? fallbackLocale(locale) : locale;
      assert.equal(rendered.meta().targetLanguage, language, label + " language");
      if (entry.target === undefined) {
        missing++;
        if (language !== locale) assert.equal(text, t(language, id, params), label + " fallback");
      }
      if (params) {
        const values = rendered.renderToParts(params).filter(part => part.type === "expression");
        for (const value of Object.values(params)) {
          const expected = typeof value === "number" ? new Intl.NumberFormat(language).format(value) : value;
          assert.ok(values.some(part => part.value === expected), label + " missing " + expected);
        }
      } else if (language === locale && !(entry.target ?? entry.source).startsWith("{{")) {
        assert.equal(text, entry.target ?? entry.source, label);
      }
    }
  }
  assert.equal(seen.size, sources.size, locale + " has missing entries");
  assert.deepEqual(catalog(locale).diagnostics(), [], locale + " has message diagnostics");
  const summary = locale === DEFAULT_LOCALE ? "source" : (seen.size - missing) + "/" + seen.size + " translated";
  console.log(locale, summary);
}

assert.equal(t("zh-CN", "ui-glass"), "透镜玻璃");
assert.equal(t("en-US", "ui-glass"), "Lens Glass");
for (const n of [0, 1, 2, 1234]) {
  const number = new Intl.NumberFormat("en-US").format(n);
  assert.equal(t("zh-CN", "blog-posts", { count: n }), number + " 篇文章");
  assert.equal(t("en-US", "blog-posts", { count: n }), number + (n === 1 ? " article" : " articles"));
  assert.equal(t("en-US", "docs-minutes", { minutes: n }), number + (n === 1 ? " minute to read" : " minutes to read"));
  assert.equal(t("en-US", "api-total", { total: n }), number + (n === 1 ? " entry" : " entries"));
}
assert.equal(t("zh-CN", "docs-search-sdk", { sdk: t("zh-CN", "docs-dotnet") }), "搜索 .NET 文档");
assert.throws(() => t("en-US", "missing-entry"), /Unknown translation/);
console.log(LOCALES.length, "locales,", CLANS.length, "clans,", sources.size, "entries each");
