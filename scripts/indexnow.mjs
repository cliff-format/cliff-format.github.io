// Compare the searchable content of two published GitHub Pages builds.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const host = "cliff-format.github.io";
const origin = "https://" + host;
const manifest = "indexnow-pages.json";
const dist = join(import.meta.dirname, "../dist");
const previous = join(process.env.RUNNER_TEMP ?? process.cwd(), "indexnow-previous.json");
const revision = process.env.GITHUB_SHA;
const key = process.env.INDEXNOW_KEY;
const read = file => readFile(join(dist, file), "utf8");

export function fingerprint(html) {
  const head = html.slice(0, html.indexOf("</head>"));
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
  assert.ok(main, "Missing static main content");
  const metadata = head.match(/<title>[^<]*<\/title>|<meta (?:name="(?:description|robots)"|property="og:image")[^>]*>|<link rel="(?:canonical|alternate)"[^>]*>|<script type="application\/ld\+json">[^<]*<\/script>/g);
  // Ignore asset hashes, navigation templates, syntax highlighting and build IDs.
  const content = main.replace(/<(script|style|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<[^>]+>/g, tag => {
      const attrs = tag.match(/\s(?:href|alt|src)="(?!\/_astro\/|data:)[^"]*"/g) ?? [];
      return attrs.join(" ") + (/^<\/(?:p|h[1-6]|li|tr|pre)>$/.test(tag) ? "\n" : "");
    })
    .replace(/\r\n/g, "\n");
  return createHash("sha256").update(JSON.stringify([metadata, content])).digest("base64url");
}

function pathOf(url) {
  const parsed = new URL(url);
  assert.ok(url === origin + parsed.pathname && !parsed.pathname.startsWith("//"), "Invalid site URL");
  return parsed.pathname;
}

async function locations(file) {
  return Array.from((await read(file)).matchAll(/<loc>([^<]+)<\/loc>/g), m => pathOf(m[1]));
}

export async function inventory() {
  const pages = {};
  for (const file of await locations("sitemap-index.xml")) {
    const paths = await locations(file);
    for (let i = 0; i < paths.length; i += 24) {
      await Promise.all(paths.slice(i, i + 24).map(async path => {
        pages[path] = fingerprint(await read(path + "index.html"));
      }));
    }
  }
  assert.ok(pages["/"], "Empty sitemap or missing homepage");
  return pages;
}

export function changes(before, after) {
  // The first release establishes the baseline and announces the localized homepages.
  if (!before) return Object.keys(after).filter(path => /^\/(?:[a-z]{2}\/)?$/.test(path));
  return [...new Set([...Object.keys(after), ...Object.keys(before)])]
    .filter(path => before[path] !== after[path]);
}

async function get(url) {
  return fetch(url, { redirect: "error", signal: AbortSignal.timeout(20000), cache: "no-store" });
}

async function published(initial) {
  const response = await get(origin + "/" + manifest + "?v=" + Date.now());
  if (initial && response.status === 404) return null;
  assert.equal(response.status, 200, "Manifest HTTP " + response.status);
  const data = await response.json();
  assert.ok(data.pages?.["/"], "Missing homepage in manifest");
  if (!initial) assert.equal(data.revision, revision, "New deployment is not visible yet");
  return data.pages;
}

export async function notify(paths, token, send = fetch) {
  const urls = paths.map(path => origin + pathOf(origin + path));
  for (let i = 0; i < urls.length; i += 10000) {
    const urlList = urls.slice(i, i + 10000);
    for (let attempt = 0; ; attempt++) {
      const response = await send("https://api.indexnow.org/indexnow", {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(30000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ host, key: token, urlList }),
      });
      console.log("IndexNow HTTP", response.status, "for", urlList.length, "URLs");
      if ([200, 202].includes(response.status)) break;
      if (response.status < 500 || attempt === 2) throw Error("IndexNow rejected the submission");
      await delay(5000 * (attempt + 1));
    }
  }
}

async function run(command) {
  if (command === "snapshot") {
    await writeFile(previous, JSON.stringify(await published(true)));
    return;
  }
  if (!key) {
    console.warn("::warning::Skipping IndexNow because INDEXNOW_KEY is not configured");
    return;
  }
  assert.ok(revision && /^[a-f0-9]{32}$/.test(key), "Missing revision or invalid INDEXNOW_KEY");
  if (command === "prepare") {
    const pages = await inventory();
    await writeFile(join(dist, manifest), JSON.stringify({ revision, pages }));
    await writeFile(join(dist, key + ".txt"), key);
    console.log("IndexNow inventory:", Object.keys(pages).length, "pages");
    return;
  }
  assert.equal(command, "submit");
  const before = JSON.parse(await readFile(previous, "utf8"));
  let after;
  for (let tries = 0; ; tries++) {
    try {
      after = await published(false);
      const check = await get(origin + "/" + key + ".txt");
      assert.ok(check.ok && (await check.text()).trim() === key, "Key file not available");
      break;
    } catch (error) {
      if (tries === 11) throw error;
      await delay(10000);
    }
  }
  const paths = changes(before, after);
  console.log("IndexNow:", paths.length, "URLs to notify");
  await notify(paths, key);
}

if (import.meta.main) await run(process.argv[2]);
