// Share Astro's repeated documentation markup across static GitHub Pages routes.
// Run after Pagefind has read the complete HTML, before uploading dist.
import { createHash } from "node:crypto";
import { readFile, writeFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { strict as assert } from "node:assert";

import { expand, parseDictionary } from "./page-layout.mjs";

const root = join(import.meta.dirname, "../dist");
const assets = new Map();
const pending = new Map();
const asset = (source, extension) => {
  let name = assets.get(source);
  if (!name) {
    const id = createHash("sha256").update(source).digest("hex").slice(0, 20);
    name = "/_astro/shared-" + id + "." + extension;
    assets.set(source, name);
    pending.set(name, source);
  }
  return name;
};

// Content-defined boundaries keep identical runs aligned after a translated
// label or a different URL changes the length of the preceding markup.
function chunks(text) {
  let start = 0, hash = 0;
  const result = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    hash = (hash << 1) + Math.imul(code + 1, 0x9e3779b1) | 0;
    if (i - start > 40 && ((hash >>> 25) === 5 || i - start >= 384) && code < 0xd800) {
      result.push(text.slice(start, i + 1));
      start = i + 1;
    }
  }
  if (start < text.length) result.push(text.slice(start));
  return result;
}

function recipeFor(parts, indices) {
  const result = [];
  for (let i = 0; i < parts.length;) {
    const start = indices.get(parts[i]);
    if (start === undefined) {
      let literal = parts[i++];
      while (i < parts.length && !indices.has(parts[i])) literal += parts[i++];
      result.push(literal);
    } else {
      let count = 1;
      while (indices.get(parts[i + count]) === start + count) count++;
      if (count > 2) result.push([start, start + count]);
      else for (let j = 0; j < count; j++) result.push(start + j);
      i += count;
    }
  }
  return JSON.stringify(result).replace(/<(?=\/?script\b|!--)/gi, "\\u003c");
}

// This function runs synchronously before Astro's original scripts. The
// dictionary and literal pieces come exclusively from the static build.
function mount(dictionary) {
  const script = document.currentScript;
  const parts = JSON.parse(script.previousElementSibling.textContent);
  const template = document.createElement("template");
  template.innerHTML = expand(parts, dictionary);
  // Template parsing exposes noscript children even in a script-enabled document.
  for (const fallback of template.content.querySelectorAll("noscript")) fallback.remove();
  const slot = template.content.querySelector("template[data-article]");
  if (slot) slot.replaceWith(document.querySelector("article"));
  document.body.replaceChildren(template.content);
}

// Leave a readable API reference with links, headings, tables and examples
// when scripting is disabled or the shared asset fails to load.
function plainArticle(article) {
  return article
    .replace(/<(svg|button|details|script)\b[^>]*>[^]*?<\/\1>/g, "")
    .replace(/<\/?(?:span|div|label)\b[^>]*>/g, "")
    .replace(/<(pre|code|td|th|table|tr|header|footer|section|time|h1|p)\b[^>]*>/g, "<$1>")
    .replace(/<a [^>]*?href="([^"]*)"[^>]*>/g, '<a href="$1">');
}

function prepare(html) {
  const start = html.indexOf(">", html.indexOf("<body")) + 1;
  const end = html.lastIndexOf("</body>");
  assert.ok(start > 0 && end > start);
  const head = html.slice(0, start).replace(/<style>([^]*?)<\/style>/g, (tag, css) =>
    css.length < 512 ? tag : '<link rel="stylesheet" href="' + asset(css, "css") + '">');
  let scripts = "";
  let body = html.slice(start, end).replace(/<script([^>]*)>([^]*?)<\/script>/g, (tag, attrs, js) => {
    if (attrs.includes("application/json")) return tag;
    scripts += js ? '<script' + attrs + ' src="' + asset(js, "js") + '"></script>' : tag;
    return "";
  });
  const article = body.match(/<article\b[^]*?<\/article>/)?.[0];
  assert.ok(article, "Missing article");
  const detail = article.includes("data-api-detail=");
  if (!detail) body = body.replace(article, () => "<template data-article></template>");
  return { head, scripts, body, article: detail ? plainArticle(article) : article };
}

async function batch(items, task) {
  for (let i = 0; i < items.length; i += 12) await Promise.all(items.slice(i, i + 12).map(task));
}

async function pack(files, dryRun) {
  const frequency = new Map();
  const pages = [];
  await batch(files, async file => {
    const html = await readFile(join(root, file), "utf8");
    if (html.includes("data-shared-layout")) throw Error("Run a fresh Astro build before packing " + file);
    const page = prepare(html);
    const parts = chunks(page.body);
    pages.push({ file, ...page, parts });
  });
  pages.sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : 0);
  for (const { parts } of pages) for (const part of parts) frequency.set(part, (frequency.get(part) ?? 0) + 1);
  const dictionary = [...frequency].filter(([, count]) => count >= 3).map(([part]) => part);
  const indices = new Map(dictionary.map((part, i) => [part, i]));
  const source = "(() => {" + expand + ";(" + mount + ")(/*layout*/" + JSON.stringify(dictionary) + "/*end*/);})();";
  const runtime = asset(source, "js");
  const published = parseDictionary(source);
  if (!dryRun) {
    await batch([...pending], ([name, text]) => writeFile(join(root, name), text));
    pending.clear();
  }
  let bytes = 0;
  await batch(pages, async ({ file, head, scripts, article, parts, body }) => {
    const json = recipeFor(parts, indices);
    const restored = expand(JSON.parse(json), published);
    assert.ok(restored === body, "Layout round trip failed for " + file);
    const html = head.replace("</head>", '<link rel="preload" as="script" href="' + runtime + '"></head>') + '<main id="main" class="docs-main" style="max-width:72rem;margin:auto;padding:1rem">' +
      article + '</main><script type="application/json" data-shared-layout>' + json +
      '</script><script src="' + runtime + '"></script>' + scripts + "</body></html>";
    bytes += Buffer.byteLength(html);
    if (!dryRun) await writeFile(join(root, file), html);
  });
  return bytes;
}

const groups = new Map();
const sample = process.argv[2];
const routes = await readdir(root, { recursive: true });
for (const file of routes.sort()) {
  const url = file.replaceAll("\\", "/");
  const match = url.match(/^((?:[a-z]{2}\/)?docs\/(?:1\.[01]\/)?)(.+)\/index\.html$/);
  if (!match || (sample && !url.startsWith(sample))) continue;
  const [, base, slug] = match;
  if (/^1\.[01]$/.test(slug) || /^(javascript|python|dotnet)-/.test(slug)) continue;
  const sdk = slug.split("/")[0];
  const key = base + (/^(javascript|python|dotnet)$/.test(sdk) ? sdk : "guides");
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(file);
}
let total = 0;
for (const [key, files] of groups) {
  const bytes = await pack(files, Boolean(sample));
  total += bytes;
  console.log(key, files.length, Math.round(bytes / files.length), "bytes/page");
}
let shared = 0;
for (const source of assets.keys()) shared += Buffer.byteLength(source);
console.log({ total, shared });
if (!sample) {
  let size = 0;
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  await batch(entries.filter(file => file.isFile()), async file => {
    const info = await stat(join(file.parentPath, file.name));
    size += info.size;
  });
  console.log("GitHub Pages payload:", size, "bytes");
  assert.ok(size < 1_000_000_000, "GitHub Pages payload exceeds 1 GB");
}
