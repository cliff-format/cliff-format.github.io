// Static post-build checks for routes, metadata, links, feeds, and assets.
// Run after `pnpm build`; does not need a browser or a server.
import { parseDictionary, unpackPage } from "./page-layout.mjs";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { LOCALES, LOCALE_PREFIX } from "../src/lib/locales.ts";
import { apiModules, sdkRelease } from "../src/lib/api/index.mjs";
import { setup } from "../src/lib/api/examples.mjs";
import { hasErrors, parse, parseTolerant, resolveEntry, validate } from "@cliff-format/core";

const root = path.resolve(import.meta.dirname, "..");
const dist = path.join(root, "dist");
const layouts = new Map();
function loadDictionary(file) {
  if (!layouts.has(file)) layouts.set(file, readFile(path.join(dist, file), "utf8").then(parseDictionary));
  return layouts.get(file);
}
async function read(file) {
  const text = await readFile(path.join(dist, file), "utf8");
  return file.endsWith(".html") ? unpackPage(text, loadDictionary) : text;
}

// CSS and preload must share one cache key for the unmodified release file.
const assets = await readdir(path.join(dist, "_astro"));
const fonts = assets.filter(name => name.startsWith("SmileySans-") && name.endsWith(".woff2"));
assert.equal(fonts.length, 1, "one bundled Smiley Sans font");
assert.match(fonts[0], /^SmileySans-Oblique\.ttf\.[\w-]+\.woff2$/, "font URL includes a content hash");
const fontUrl = "/_astro/" + fonts[0];
const original = await readFile(path.join(root, "assets/fonts/SmileySans-Oblique.ttf.woff2"));
assert.ok(original.equals(await readFile(path.join(dist, fontUrl))), "original WOFF2 bytes");
const appSheet = assets.find(name => /^app\.[\w-]+\.css$/.test(name));
assert.ok(appSheet, "the shared stylesheet uses a content hash");
const css = await read("_astro/" + appSheet);
const face = css.match(/@font-face\s*\{[^}]*\}/g)?.find(rule => rule.includes(fontUrl));
assert.ok(face && /font-display:\s*swap/.test(face), "the original font replaces slow fallbacks");
for (const name of ["JetBrainsMono-400.woff2", "FieldSans.woff2"]) {
  const encoded = (await readFile(path.join(dist, "fonts", name))).toString("base64");
  assert.ok(css.includes("data:font/woff2;base64," + encoded), name + " is cached with the stylesheet");
}

assert.match(await read("fonts/OFL.txt"), /with Reserved Font Name <Smiley> and <得意黑>\./);

const locales = LOCALES.map(locale => LOCALE_PREFIX[locale] ? LOCALE_PREFIX[locale] + "/" : "");
const originalChapters = [
  "javascript", "javascript/web", "javascript/tools", "javascript/api",
  "python", "python/conversion", "python/api",
  "dotnet", "dotnet/runtime", "dotnet/conversion", "dotnet/build", "dotnet/api",
];
const modulePaths = {
  javascript: ["core", "i18n", "i18n-lite", "i18n-react", "json", "translate", "vite"],
  python: ["core", "converter"],
  dotnet: ["cliffformat", "cliffformat-i18n", "cliffformat-authoring", "cliffformat-converters",
    "cliffformat-generators", "cliffformat-i18n-generators", "cliffformat-msbuild"],
};
const sdkDocs = [...originalChapters, ...Object.entries(modulePaths).flatMap(([sdk, modules]) =>
  modules.map(module => sdk + "/api/" + module))];
const docs = [
  "getting-started",
  "installation",
  "syntax",
  "context",
  "vocabularies",
  "icu",
  "glossary",
  ...sdkDocs,
  "validation",
  "specification",
  "translation-workflow",
  "translation-kit",
  "evidence",
];
const posts = [
  "context-is-the-format",
  "tolerant-parsing-for-models",
  "release-1-0",
  "release-1-1",
  "release-1-2",
  "translation-kit",
];
const redirects = {
  "glossary-as-output": "glossary",
  "icu-inside-quotes": "icu",
  "toolchain-map": "javascript/web",
};
const editions = [
  ["1.0", ["specification", "migration", ...sdkDocs]],
  ["1.1", docs.filter(slug => !["translation-workflow", "translation-kit", "evidence"].includes(slug))],
  ["1.2", docs],
];

const apiSlugs = new Map();
const dictionaries = new Map();
let apiPages = 0;
async function checkApiPages(overview, base, sdk, snapshot, version, locale) {
  const en = locale !== "zh-CN";
  if (en && locale !== "en-US" && !dictionaries.has(locale)) {
    const file = path.join(root, "src/data/api-locales", locale + ".json");
    dictionaries.set(locale, JSON.parse(await readFile(file, "utf8")));
  }
  const groups = apiModules(sdk, snapshot, version, en, dictionaries.get(locale));
  const file = base + sdk + "/api/";
  assert.equal(groups.length, modulePaths[sdk].length, file);
  assert.ok(overview.includes("data-api-overview") && !overview.includes("data-api-example"), file);
  const tree = overview.match(/<section[^>]*data-api-tree[\s\S]*?<\/section>/)?.[0];
  assert.ok(tree, file + " missing API directory");
  const shared = await read("api-navigation/" + locale + "/" + version + "/" + sdk + "/index.html");
  assert.ok(shared.includes('<meta name="robots" content="noindex"'), file + " navigation fragment");
  for (const markup of [tree, shared]) {
    assert.ok(markup.includes("tree-branch") && markup.includes("vertical-track") && markup.includes("track-lens"), file);
  }
  const lookup = JSON.parse(overview.match(/<script[^>]*data-api-lookup[^>]*>([\s\S]*?)<\/script>/)[1]);
  const symbols = groups.flatMap(group => group.items);
  const parts = symbols.flatMap(item => [item, ...item.methods]);
  // Read one SDK edition in bounded batches. Verification still reports errors in route order.
  const details = new Map();
  for (let i = 0; i < parts.length; i += 12) {
    await Promise.all(parts.slice(i, i + 12).map(async part => {
      details.set(part, await read(base + part.slug + "/index.html"));
    }));
  }
  apiPages += parts.length;
  assert.equal(new Set(parts.map(part => part.slug.toLowerCase())).size, parts.length, file + " route collision");
  const hrefs = new Map(lookup.map(row => [row.id, row.href]));
  const ids = new Set(parts.map(p => p.id));
  assert.equal(ids.size, parts.length, file + " duplicate API anchor");
  const fields = symbols.flatMap(item => item.fields.filter(field => field.id));
  for (const field of fields) ids.add(field.id);
  assert.equal(ids.size, parts.length + fields.length, file + " duplicate field anchor");
  assert.deepEqual(new Set(lookup.map(row => row.id)), ids, file + " search coverage");
  for (const group of groups) {
    const route = "/" + base + group.slug + "/";
    assert.ok(tree.includes('href="' + route + '"'), file + " missing directory link " + route);
    const html = await read(base + group.slug + "/index.html");
    assert.ok(html.includes('data-module="' + group.group + '"'), route);
    assert.ok(!html.includes("data-api-example") && html.includes('class="api-table"'), route);
    for (const item of group.items) {
      let owner;
      for (const part of [item, ...item.methods]) {
        const href = "/" + base + part.slug + "/";
        const link = 'href="' + href + '"';
        assert.equal(hrefs.get(part.id), href, part.id);
        assert.ok(tree.includes(link) && shared.includes(link), file + " missing tree link " + part.id);
        assert.ok((part === item ? html : owner).includes(link), "missing index link " + href);
        const detail = details.get(part);
        if (part === item) owner = detail;
        assert.ok(detail.includes('data-api-detail="' + part.id + '"'), href);
        assert.ok(detail.includes('rel="canonical" href="https://cliff-format.github.io' + href + '"'), href);
        assert.ok(detail.includes('data-pagefind-filter="version:' + version + '"') &&
          detail.includes('data-pagefind-filter="sdk:' + sdk + '"'), href);
        assert.equal(detail.split("<h1 ").length, 2, href + " heading");
        for (const attr of ["example", "purpose", "signature", "detail", ...(part.result ? ["result"] : [])]) {
          assert.equal(detail.split(" data-api-" + attr).length - 1, 1, href + " rendered " + attr);
        }
        const purpose = detail.match(/data-api-purpose>([^<]*)</)?.[1];
        assert.equal(purpose?.replaceAll("&#39;", "\x27").replaceAll("&quot;", '"')
          .replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&"),
          part.purpose, href + " localized purpose");
        if (part.args.length) assert.ok(detail.includes('id="parameters"'), href);
        for (const field of part.fields.filter(f => f.id)) {
          assert.ok(detail.includes('id="' + field.id + '"'), href + "#" + field.id);
          assert.equal(hrefs.get(field.id), href + "#" + field.id);
          assert.ok(shared.includes('href="' + href + "#" + field.id + '"'), field.id);
        }
      }
    }
    assert.ok(setup(sdk, group.group, version)?.trim(), route + " missing example setup");
  }
  for (const item of symbols) {
    const examples = new Set();
    for (const method of item.methods) {
      const key = method.name + "\n" + method.example;
      assert.ok(!examples.has(key), file + " duplicate overload example for " + method.id);
      examples.add(key);
    }
  }
  for (const [group, entries] of Object.entries(snapshot)) {
    for (const name of Object.keys(entries)) {
      const id = group.replace("/", "-") + "-" + name;
      assert.ok(ids.has(id), file + " missing " + id);
    }
  }
  for (const p of parts) {
    const key = file + "#" + p.id;
    assert.ok(p.purpose.trim() && p.example.trim() && p.example !== p.signature, key);
    assert.doesNotMatch(p.example, /@VERSION|@RELEASE|↵/, key);
    if (p.kind === "fn") assert.ok(p.result?.trim(), key + " needs a return description");
    for (const field of [...p.args, ...p.fields]) {
      assert.ok(field.meaning.trim(), key + " missing " + field.name);
      if (field.link) assert.ok(ids.has(field.link), key + " references " + field.link);
    }
  }
  if (en) {
    const samples = sections => sections.flatMap(g => g.items.flatMap(i => [i, ...i.methods].map(p => [p.id, p.example])));
    assert.deepEqual(samples(groups), samples(apiModules(sdk, snapshot, version, false)), file);
  }
}

// Keep each translation and archive self-contained. Only complete examples have a header.
for (const locale of LOCALES) {
  const lang = locale.split("-")[0];
  const prefix = lang === "zh" ? "" : lang + "/";
  console.log("Checking guides and API pages for", locale);
  for (const [version, slugs] of editions) {
    const folder = version === "1.2" ? "" : version + "/";
    const base = prefix + "docs/" + folder;
    for (const sdk of Object.keys(modulePaths)) {
      const release = sdkRelease(sdk, version);
      const snapshot = JSON.parse(await readFile(path.join(root, "src/data/api", sdk + "-" + release + ".json"), "utf8"));
      apiSlugs.set(base + sdk, new Set(apiModules(sdk, snapshot, version, false)
        .flatMap(g => g.items.flatMap(item => [item, ...item.methods].map(part => "/" + base + part.slug + "/")))));
    }
    for (const slug of slugs) {
      const file = base + slug + "/index.html";
      const entry = sdkDocs.includes(slug) && !slug.includes("/") ? slug + "/index" : slug;
      const source = await readFile(path.join(root, "src/content/docs", lang, folder, entry + ".mdx"), "utf8");
      assert.doesNotMatch(source, /github\.com\/cliff-format\/cliff-(?:js|python|dotnet)\b/, file);
      for (const [, text] of source.matchAll(/^```cliff[^\n]*\n(CLIFF [\s\S]*?)^```/gm)) {
        assert.deepEqual(validate(text), [], file + ": invalid example");
        assert.equal(parse(text).specVersion, version, file + ": example version");
      }
      if (sdkDocs.includes(slug)) {
        const html = await read(file);
        assert.ok(html.includes(`data-pagefind-filter="version:${version}"`), file);
        for (const [other] of editions) {
          const target = other === "1.2" ? "" : other + "/";
          assert.ok(html.includes(`href="/${prefix}docs/${target}${slug}/"`), file + ": missing version " + other);
        }
        for (const [, href] of source.matchAll(/\]\((\/[^)]+)\)/g)) {
          assert.ok(slugs.some(target => href.split("#")[0] === "/" + base + target + "/") ||
            apiSlugs.get(base + slug.split("/")[0]).has(href.split("#")[0]),
            file + " links out of edition: " + href);
        }
        const sdk = slug.split("/")[0];
        assert.ok(html.includes(`data-pagefind-filter="sdk:${sdk}"`), file);
        assert.ok(html.includes(`data-directory="${sdk}"`), file);
        assert.ok(html.includes(`/src/content/docs/${lang}/${folder}${entry}.mdx`), file);
        for (const other of ["javascript", "python", "dotnet"]) {
          if (other !== sdk) assert.ok(!html.includes(`data-directory="${other}"`), file);
        }
        for (const [, link] of html.matchAll(/<a[^>]+href="([^"]+)"[^>]+rel="(?:prev|next)"/g)) {
          assert.ok(link.startsWith("/" + base + sdk + "/"), file + " crosses SDK directories");
        }
        if (slug === sdk) assert.ok(source.includes("/" + base + sdk + "/api/"), file);
        if (slug.endsWith("/api")) {
          const release = sdkRelease(sdk, version);
          assert.ok(html.includes(release), file);
          const snapshot = JSON.parse(await readFile(path.join(root, "src/data/api", sdk + "-" + release + ".json"), "utf8"));
          await checkApiPages(html, base, sdk, snapshot, version, locale);
        }
      }
    }
  }
}

for (const example of ["player", "play", "inbox", "inbox.pending"]) {
  const text = await read("examples/" + example + ".cliff");
  assert.match(text, /^CLIFF 1\.2\r?\n/);
  assert.deepEqual(validate(text), []);
  if (example === "inbox.pending") {
    const entries = parse(text).groups.flatMap(group => group.entries);
    assert.deepEqual(entries.map(({ id, status }) => [id, status]),
      [["total", "reviewed"], ["send", "final"], ["reply", "initial"]]);
    assert.equal(entries.find(entry => entry.id === "reply").target, undefined);
  }
  if (example === "play") {
    const doc = parse(text);
    assert.deepEqual(doc.groups.map(g => g.entries[0].target), ["播放", "游玩", "戏剧"]);
    assert.deepEqual(doc.groups.map(g => resolveEntry(doc, g, g.entries[0]).context),
      ["Music player", "Video game", "Stage production"]);
  }
}
const homeDescriptions = new Set();
for (const locale of LOCALES) {
  const prefix = LOCALE_PREFIX[locale] ? LOCALE_PREFIX[locale] + "/" : "";
  const file = `${prefix}index.html`;
  assert.ok(existsSync(path.join(dist, file)), `missing home page: ${file}`);
  const html = await read(file);
  assert.match(html, /<title>[^<]+<\/title>/, `${file}: title`);
  const head = html.slice(0, html.indexOf("</head>"));
  for (const name of ["google-site-verification", "msvalidate.01", "yandex-verification"]) {
    const marker = `<meta name="${name}" content="`;
    assert.equal(head.split(marker).length - 1, prefix ? 0 : 1, `${file}: ${name}`);
    if (!prefix) {
      const token = head.split(marker)[1].split('"')[0];
      assert.match(token, /^[\w-]+$/, name + " verification value");
      assert.ok(head.indexOf(marker) < head.indexOf("location.replace"), name + " before redirect");
    }
  }
  assert.ok(html.includes(`<html lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}"`));
  assert.match(html, /CLIFF 1\.2\.0/);
  assert.equal((html.match(/name="play-metric"/g) ?? []).length, 4, file + ": benchmark views");
  assert.ok(html.includes('class="bd-text"') && html.includes('class="text-track"'), file + ": shared text backdrop");
  assert.equal((html.match(/class="scene-art"/g) ?? []).length, 3, file + ": overview devices");
  assert.ok(html.includes("data-film") && html.includes("data-skip") && html.includes("data-replay"));
  assert.ok(html.includes('src="/logos/film-python.webp"') && existsSync(path.join(dist, "logos/film-python.webp")));
  assert.ok(html.includes('src="/audio/in-context.mp3?v=6"') && html.includes("data-sound") && existsSync(path.join(dist, "audio/in-context.mp3")));
  assert.doesNotMatch(html, /<video\b|<iframe\b|data-tutorial|\/game\//);
  assert.equal((html.match(/data-code-scene="/g) ?? []).length, 3);
  assert.ok(html.includes('href="/examples/play.cliff"'));
  assert.ok(html.includes('href="/examples/inbox.cliff"'));
  assert.ok(html.includes('href="/examples/site-kit.zip"'));
  assert.equal((html.match(/name="kit-step"/g) ?? []).length, 5);
  assert.ok(html.includes('href="#translation-kit"') && html.includes('id="translation-kit"'));
  assert.ok(html.includes('href="/' + prefix + 'docs/translation-kit/"'));
  assert.equal((html.match(/name="play-export"/g) ?? []).length, 4, file + ": format comparisons");
  assert.equal((html.match(/name="play-count"/g) ?? []).length, 3, file + ": MF2 counts");
  assert.equal((html.match(/name="play-width"/g) ?? []).length, 2, file + ": width examples");
  const url = "https://cliff-format.github.io/" + prefix;
  const canonical = [...head.matchAll(/rel="canonical" href="([^"]+)"/g)];
  assert.deepEqual(canonical.map(match => match[1]), [url], file + ": canonical");
  const schemas = [...head.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
    .map(match => JSON.parse(match[1]));
  const page = schemas.find(schema => schema["@type"] === "WebPage");
  const site = schemas.find(schema => schema["@type"] === "WebSite");
  assert.equal(page.url, url, file + ": localized homepage URL");
  assert.equal(page.inLanguage, locale, file + ": homepage language");
  assert.equal(page.isPartOf["@id"], site["@id"], file + ": shared website");
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
  assert.ok(main && !main.includes('id="intro-film"'), file + ": keep the film outside main");
  assert.equal((main.match(/<h1\b/g) ?? []).length, 1, file + ": one main heading");
  const intro = main.match(/<\/h1>\s*<p>([^<]+)<\/p>/)?.[1];
  assert.ok(intro && !homeDescriptions.has(intro), file + ": distinct localized introduction");
  homeDescriptions.add(intro);
  assert.match(
    html,
    /property="og:image" content="https:\/\/cliff-format\.github\.io\/og\/(?:en-)?default\.png"/,
    `${file}: og image`,
  );
  assert.match(html, /hreflang="x-default"/, `${file}: hreflang`);
  assert.match(html, /application\/ld\+json/, `${file}: JSON-LD`);
  const hreflangs = [...html.matchAll(/rel="alternate" hreflang=/g)].length;
  assert.equal(hreflangs, LOCALES.length + 1, `${file}: all locales plus x-default`);
}

for (const prefix of locales)
  for (const slug of docs) {
    const file = `${prefix}docs/${slug}/index.html`;
    assert.ok(existsSync(path.join(dist, file)), `missing doc: ${slug}`);
    const html = await read(file);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, `${file}: one h1`);
    assert.match(html, /data-pagefind-body/, `${file}: indexed`);
    assert.match(html, /href="\/(?:[a-z]{2}\/)?docs\/[^"#]+\/"/, `${file}: docs sidebar links`);
    const image = new URL(html.match(/property="og:image" content="([^"]+)"/)[1]);
    assert.ok(existsSync(path.join(dist, image.pathname)), `${file}: og file exists`);
    assert.ok(html.includes('data-pagefind-filter="version:1.2"'));
    if (editions[1][1].includes(slug)) {
      const archive = await read(prefix + "docs/1.1/" + slug + "/index.html");
      assert.ok(archive.includes('data-pagefind-filter="version:1.1"'));
      assert.ok(archive.includes('href="/' + prefix + 'docs/1.1/python/"'));
    }
    if (slug === "getting-started") {
      const archive = await read(prefix + "docs/1.1/getting-started/index.html");
      assert.equal(archive.match(/data-code-group=/g)?.length, 3, file + " archived install commands");
    }
    if (slug === "getting-started" || slug === "installation") {
      assert.equal(html.match(/data-code-group=/g)?.length, 3, `${file}: all package managers render without JS`);
      assert.match(html, /class="code-title">(?:check\.mjs|vite\.config\.ts)</, `${file}: named code fence`);
    }
    if (slug === "installation") {
      assert.match(html, /class="[^"]*\bfile-tree\b[^"]*"/, `${file}: file tree`);
      assert.match(html, /<summary class="tree-row">/, `${file}: native folder disclosure`);
    }
  }
for (const prefix of locales) {
  for (const slug of editions[0][1]) {
    const html = await read(prefix + "docs/1.0/" + slug + "/index.html");
    assert.ok(html.includes('data-pagefind-filter="version:1.0"'));
    assert.ok(html.includes('href="/' + prefix + 'docs/1.0/python/"'));
  }
}
for (const prefix of locales)
  for (const slug of posts) {
    const file = `${prefix}blog/${slug}/index.html`;
    assert.ok(existsSync(path.join(dist, file)), `missing post: ${slug}`);
    const source = await readFile(path.join(root, "src/content/blog", prefix ? prefix.slice(0, -1) : "zh", slug + ".mdx"), "utf8");
    for (const [, text] of source.matchAll(/^```cliff[^\n]*\n(CLIFF [\s\S]*?)^```/gm)) {
      assert.ok(!hasErrors(validate(text)), file + ": invalid blog example");
    }
    if (slug === "tolerant-parsing-for-models") {
      const sample = source.match(/```text title="draft.cliff"\r?\n([\s\S]*?)```/)[1];
      const { corrections } = parseTolerant(sample);
      assert.deepEqual(corrections.map(c => [c.line, c.category]), [[11, "tag-quote"]]);
      const quoted = sample.replace("<save>", '<"save">');
      assert.deepEqual(parseTolerant(quoted).corrections.map(c => [c.line, c.category, c.before, c.after]), [
        [7, "name-quote", '"save"', "save"],
        [11, "tag-quote", '"translated"', "translated"],
      ]);
      const clean = sample.replace('"translated"', "translated");
      assert.deepEqual(parseTolerant(clean.replace("<save>", "<bad_id>")).corrections, []);
      for (const marker of ["</terms>", "<.hidden>"]) {
        assert.throws(() => parseTolerant(clean.replace("<save>", marker)));
      }
      assert.throws(() => parseTolerant(quoted.replace('"translated"', '"approved"')));
      assert.throws(() => parseTolerant(sample.replace('"translated"', "approved")));
      assert.throws(() => parseTolerant(sample.replace("CLIFF 1.1", "CLIFF 1.2")));
    }
    const html = await read(file);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, `${file}: one h1`);
    assert.match(html, /"@type":"BlogPosting"/, `${file}: BlogPosting JSON-LD`);
    assert.match(html, /data-pagefind-body/, `${file}: indexed`);
    assert.ok(
      existsSync(path.join(dist, "og", `${prefix ? "en-" : ""}blog-${slug}.png`)),
      `${file}: og file exists`,
    );
  }

for (const file of ["docs/index.html", "blog/index.html", "404.html"]) {
  assert.ok(existsSync(path.join(dist, file)), `missing ${file}`);
}
for (const file of [
  "rss.xml",
  "robots.txt",
  "sitemap-index.xml",
  "pagefind/pagefind.js",
  "pagefind/pagefind-entry.json",
]) {
  assert.ok(existsSync(path.join(dist, file)), `missing ${file}`);
}
for (const prefix of locales) {
  const rss = await read(prefix + "rss.xml");
  const list = await read(prefix + "blog/index.html");
  assert.equal((rss.match(/<item>/g) ?? []).length, posts.length, "RSS has one item per post");
  assert.ok(rss.includes(`<link>https://cliff-format.github.io/${prefix}blog/</link>`));
  for (const slug of posts) {
    assert.ok(rss.includes("/" + prefix + "blog/" + slug + "/"), slug + " in feed");
    assert.ok(list.includes(`href="/${prefix}blog/${slug}/"`), slug + " in blog");
  }
}
const origin = "https://cliff-format.github.io";
assert.ok((await read("robots.txt")).includes(`Sitemap: ${origin}/sitemap-index.xml`));
const locations = xml => Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);
const sitemapFiles = locations(await read("sitemap-index.xml"));
assert.ok(sitemapFiles.length > 0, "sitemap index has a child sitemap");
const sitemap = (await Promise.all(sitemapFiles.map(url => {
  assert.equal(new URL(url).origin, origin);
  return read(new URL(url).pathname.slice(1));
}))).join("\n");
const urls = locations(sitemap);
const remaining = new Set(urls);
assert.equal(remaining.size, urls.length, "duplicate sitemap URLs");
const previews = new Set((await readdir(path.join(dist, "og"))).map(name => origin + "/og/" + name));
const redirectFiles = new Set();
for (const prefix of ["", "en/"]) {
  for (const folder of ["", "1.0/", "1.1/"]) {
    const base = prefix + "docs/" + folder;
    for (const slug of originalChapters.filter(slug => slug.includes("/"))) {
      const route = base + slug.replace("/", "-") + "/";
      const html = await read(route + "index.html");
      assert.ok(html.includes(`content="0;url=/${base}${slug}/"`), route);
      assert.ok(!sitemap.includes("/" + route), route);
      redirectFiles.add(path.join(dist, route, "index.html"));
    }
  }
  for (const [old, tutorial] of Object.entries(redirects)) {
    const route = prefix + "blog/" + old + "/";
    const html = await read(route + "index.html");
    assert.ok(html.includes(`content="0;url=/${prefix}docs/${tutorial}/"`), route);
    assert.ok(!html.includes("data-pagefind-body") && !sitemap.includes("/" + route), route);
    assert.ok(!existsSync(path.join(dist, "og", (prefix ? "en-" : "") + "blog-" + old + ".png")), route);
    redirectFiles.add(path.join(dist, route, "index.html"));
  }
}
assert.ok(sitemap.includes("/docs/syntax/"), "sitemap includes docs");
assert.ok(sitemap.includes("/blog/context-is-the-format/"), "sitemap includes blog");
assert.ok(!sitemap.includes("/og/"), "sitemap excludes generated images");
assert.ok(!sitemap.includes("/ui/"), "the development catalog stays out of the sitemap");
for (const path of ["ui/index.html", "en/ui/index.html"]) {
  await assert.rejects(read(path), { code: "ENOENT" }, "no development catalog in production");
}
// Walk internal links in generated HTML and fail on the first broken destination.
const pages = [];
async function collect(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "pagefind" && entry.name !== "api-navigation") await collect(full);
    } else if (entry.name.endsWith(".html")) pages.push(full);
  }
}
await collect(dist);
const broken = [];
const anchors = new Map();
const fragments = [];
const checkedRoutes = new Set();
// V8 can keep the entire page alive for a single captured substring.
// Copy only the strings needed after the current page has been checked.
const copyText = text => Buffer.from(text).toString();
for (const full of pages) {
  if (redirectFiles.has(full)) continue;
  const html = await read(path.relative(dist, full));
  if (/^(?:[a-z]{2}\/)?(?:(?:docs|blog)\/|index\.html$)/.test(path.relative(dist, full).split(path.sep).join("/"))) {
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(match => copyText(match[1])));
    anchors.set(full, ids);
    for (const [, href, route, hash] of html.matchAll(/\shref="((\/[^"?#]*)?#([^"]+))"/g)) {
      const id = decodeURIComponent(hash);
      if (!route) {
        if (!ids.has(id)) broken.push(`${href} in ${path.relative(dist, full)}`);
        continue;
      }
      const target = path.join(dist, route, "index.html");
      fragments.push({ full, target, href: copyText(href), id: copyText(id) });
    }
  }
  const head = html.slice(0, html.indexOf("</head>"));
  const route = "/" + path.relative(dist, full).split(path.sep).join("/").replace(/index\.html$/, "");
  if (/\/404(?:\.html|\/)$/.test(route)) {
    assert.ok(head.includes('name="robots" content="noindex'), route);
    assert.ok(!head.includes('rel="canonical"') && !head.includes("hreflang="), route);
  } else {
    const url = origin + route;
    assert.ok(remaining.delete(url), "missing sitemap URL " + url);
    assert.ok(head.includes(`rel="canonical" href="${url}"`), route);
    assert.ok(head.includes('name="robots" content="index, follow'), route);
    assert.match(head, /<title>[^<]+<\/title>/, route);
    assert.match(head, /<meta name="description" content="[^"]+"/, route);
    assert.ok(head.includes(`property="og:url" content="${url}"`), route);
    const image = head.match(/property="og:image" content="([^"]+)"/)?.[1];
    assert.ok(previews.has(image), "missing preview " + image + " for " + route);
    const suffix = route.replace(/^\/(?:[a-z]{2}\/)?/, "");
    const alternates = [...head.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)];
    assert.equal(alternates.length, LOCALES.length + 1, route);
    const links = new Map(alternates.map(([, lang, href]) => [lang, href]));
    for (const [i, lang] of LOCALES.entries()) {
      assert.equal(links.get(lang), origin + "/" + locales[i] + suffix, route + " " + lang);
    }
    assert.equal(links.get("x-default"), origin + "/" + suffix, route);
    for (const [, json] of head.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)) {
      const schema = JSON.parse(json);
      if (schema["@type"] === "BreadcrumbList") {
        assert.ok(schema.itemListElement.length >= 2, route);
        assert.equal(schema.itemListElement.at(-1).item, url, route);
      }
      if (schema.mainEntityOfPage) assert.equal(schema.mainEntityOfPage, url, route);
      if (schema.image) assert.equal(schema.image, image, route);
    }
  }
  assert.ok(head.includes(`rel="stylesheet" href="/_astro/${appSheet}"`), `missing blocking CSS in ${full}`);
  assert.ok(head.includes("cliff-theme"), `missing early theme in ${full}`);
  assert.ok(head.includes(`rel="preload" href="${fontUrl}" as="font" type="font/woff2" crossorigin`),
    `missing matching font preload in ${full}`);
  assert.ok(!head.includes("data:font/woff2"), `avoid duplicating font data in ${full}`);
  for (const match of html.matchAll(/href="([^"]+)"/g)) {
    const href = match[1];
    if (!href.startsWith("/") || href.startsWith("//")) continue;
    const clean = href.split(/[?#]/)[0];
    if (checkedRoutes.has(clean)) continue;
    checkedRoutes.add(copyText(clean));
    if (clean.startsWith("/_astro/")) {
      if (!existsSync(path.join(dist, clean.slice(1))))
        broken.push(`${href} in ${path.relative(dist, full)}`);
      continue;
    }
    const target = clean.endsWith("/") ? path.join(dist, clean, "index.html") : path.join(dist, clean);
    if (!existsSync(target)) broken.push(`${href} in ${path.relative(dist, full)}`);
  }
}
assert.equal(remaining.size, 0, "unexpected sitemap URLs: " + [...remaining].slice(0, 5).join(", "));
console.log("SEO checks:", urls.length, "canonical URLs with matching language links");
for (const { full, target, href, id } of fragments) {
  if (!anchors.get(target)?.has(id)) broken.push(`${href} in ${path.relative(dist, full)}`);
}
assert.deepEqual(broken, [], `broken internal links:\n${broken.slice(0, 20).join("\n")}`);
const indexed = await read("pagefind/pagefind-entry.json");
assert.deepEqual(Object.keys(JSON.parse(indexed).languages).sort(), LOCALES.map(locale => locale.toLowerCase()).sort());
const docCount = editions.reduce((count, [, slugs]) => count + slugs.length, 0) + apiPages / locales.length;
const perLanguage = docCount + editions.length + posts.length + 1;
for (const lang of LOCALES.map(locale => locale.toLowerCase())) assert.equal(JSON.parse(indexed).languages[lang].page_count, perLanguage);

console.log(`static checks: ${pages.length} pages including ${apiPages} API pages, ${docCount} docs and ${posts.length} posts per language, links ok`);
