// Validate translated guides and API messages before rendering the site.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { apiModules, sdkRelease } from "../src/lib/api/index.mjs";
import { LOCALES } from "../src/lib/locales.ts";

const root = join(import.meta.dirname, "../src");
const read = file => readFileSync(file, "utf8").replaceAll("\r", "");
const locales = LOCALES.filter(locale => locale !== "zh-CN" && locale !== "en-US");

function parts(text) {
  const code = [];
  const prose = text.replace(/^ *```[^\n]*\n[\s\S]*?^ *``` *$/gm, block => {
    code.push(block);
    return "";
  });
  return {
    code,
    identifiers: (prose.match(/`[^`\n]+`/g) ?? []).sort(),
    links: (prose.match(/\]\([^)]+\)/g) ?? []).sort(),
    metadata: prose.match(/^(section|order|tags|publishedAt|updatedAt): .*/gm),
  };
}

for (const section of ["docs", "blog"]) {
  const folder = join(root, "content", section);
  const files = language => readdirSync(join(folder, language), { recursive: true })
    .filter(file => /\.mdx?$/.test(file)).sort();
  const originals = files("en");
  const expected = originals.map(file => parts(read(join(folder, "en", file))));
  for (const locale of locales) {
    const language = locale.split("-")[0];
    assert.deepEqual(files(language), originals, locale + " " + section + " coverage");
    for (const [i, file] of originals.entries()) {
      const path = join(folder, language, file);
      const text = read(path);
      assert.doesNotMatch(text, /▁|&lt;unk>|\uFFFD|(?:^|\s|و)@\d+\b/m, path);
      const actual = parts(text);
      actual.links = actual.links.map(link => link.replace("](/" + language + "/", "](/en/")).sort();
      for (const key of Object.keys(actual)) {
        assert.deepEqual(actual[key], expected[i][key], path + " " + key);
      }
    }
  }
  console.log(section, originals.length, "files per translation");
}

const translations = new Map(locales.map(locale => [locale,
  JSON.parse(read(join(root, "data/api-locales", locale + ".json")))]));
const sources = new Set();
for (const sdk of ["javascript", "python", "dotnet"]) for (const version of ["1.0", "1.1", "1.2"]) {
  const snapshot = JSON.parse(read(join(root, "data/api", sdk + "-" + sdkRelease(sdk, version) + ".json")));
  const groups = apiModules(sdk, snapshot, version, true);
  for (const group of groups) for (const item of group.items) for (const part of [item, ...item.methods]) {
    sources.add(part.purpose);
    if (part.result) sources.add(part.result);
    for (const field of [...part.args, ...part.fields]) sources.add(field.meaning);
  }
  for (const dictionary of translations.values()) apiModules(sdk, snapshot, version, true, dictionary);
}
for (const [locale, dictionary] of translations) {
  assert.deepEqual(new Set(Object.keys(dictionary)), sources, locale + " API message coverage");
  for (const [source, value] of Object.entries(dictionary)) {
    assert.doesNotMatch(value, /▁|<unk>|\uFFFD/, locale + " " + source);
    if (source.includes("分辨率")) assert.ok(value.includes("分辨率"), locale + " " + source);
  }
}
console.log(sources.size, "API messages in", locales.length, "additional languages");
