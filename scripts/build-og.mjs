// Generate static Open Graph images from documentation and blog frontmatter.
// Usage: pnpm build:og (rerun after changing a title, description, or tag).
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createSiteCatalog } from "../src/lib/catalog.ts";
import { readCatalogs } from "./catalogs.mjs";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "public", "og");
const wordmark = await readFile(path.join(root, "public", "logos", "cliff-wordmark-dark.svg"));
const wordmarkHref = `data:image/svg+xml;base64,${wordmark.toString("base64")}`;

const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function frontmatter(text) {
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
  const data = {};
  for (const line of block.split(/\r?\n/)) {
    const colon = line.indexOf(":");
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim();
    let value = line.slice(colon + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    data[key] = value;
  }
  return data;
}

function units(text) {
  let total = 0;
  for (const char of text) {
    if (/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/.test(char)) total += 1;
    else if (/\s/.test(char)) total += 0.32;
    else total += 0.56;
  }
  return total;
}

function wrap(text, maxUnits) {
  const tokens =
    text.match(
      /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]|[^\s\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]+|\s+/g,
    ) ?? [];
  const lines = [];
  let current = "";
  for (const token of tokens) {
    if (current && units(current + token) > maxUnits) {
      lines.push(current.trimEnd());
      current = /^\s+$/.test(token) ? "" : token;
    } else {
      current += token;
    }
  }
  if (current.trim()) lines.push(current.trimEnd());
  return lines;
}

function textLines(lines, { x, y, size, lineHeight, fill, weight = 500, maxLines }) {
  const visible = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    visible[maxLines - 1] = visible[maxLines - 1].replace(/[，。；：、,.!?]?$/, "…");
  }
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" font-family="Microsoft YaHei, Noto Sans CJK SC, Noto Sans SC, sans-serif">${visible
    .map((line, index) => `<tspan x="${x}" dy="${index === 0 ? 0 : lineHeight}">${esc(line)}</tspan>`)
    .join("")}</text>`;
}

const latest = "1.2";
function artwork({ title, description, kicker, version = latest, footer = "cliff-format.github.io" }) {
  const titleLines = wrap(title, 17.2);
  const titleSize = titleLines.length > 2 ? 54 : 62;
  const titleLineHeight = Math.round(titleSize * 1.22);
  const descStart = 258 + (titleLines.length - 1) * titleLineHeight + 70;
  const descLines = wrap(description, 42);
  const background = Array.from({ length: 18 }, (_, row) => {
    const words =
      row % 3 === 0
        ? "CONTEXT CLAN GROUP ENTRY SOURCE TARGET STATUS TYPE"
        : row % 3 === 1
          ? "语境 家族 分组 条目 原文 译文 状态 类型 上下文 本地化"
          : "CLIFF " + version + "  NAMESPACE  LANGUAGE  GLOSSARY  ICU  REFERENCE";
    return `<text x="-390" y="${-140 + row * 46}" font-size="29" letter-spacing="8" fill="#ffffff" opacity="0.065" font-family="Consolas, monospace">${esc(words.repeat(3))}</text>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#131516"/><stop offset="0.58" stop-color="#0e0f10"/><stop offset="1" stop-color="#0a0b0c"/></linearGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#bg)"/>
    <g transform="rotate(-20 600 315)">${background}</g>
    <rect x="28" y="28" width="1144" height="574" rx="36" fill="#ffffff" fill-opacity="0.025" stroke="#ffffff" stroke-opacity="0.12"/>
    <image x="68" y="43" width="195" height="62" href="${wordmarkHref}"/>
    <text x="1132" y="82" text-anchor="end" fill="#8f9993" font-size="18" font-family="Consolas, monospace" letter-spacing="2">${esc(footer)}</text>
    <circle cx="77" cy="172" r="5" fill="#00c853"/>
    <text x="95" y="180" fill="#73f0a4" font-size="21" font-weight="600" font-family="Microsoft YaHei, Noto Sans CJK SC, sans-serif">${esc(kicker)}</text>
    ${textLines(titleLines, { x: 72, y: 258, size: titleSize, lineHeight: titleLineHeight, fill: "#f2f4f2", weight: 700, maxLines: 3 })}
    ${textLines(descLines, { x: 74, y: descStart, size: 24, lineHeight: 36, fill: "#bcc1be", weight: 400, maxLines: 3 })}
    <rect x="72" y="566" width="1056" height="1" fill="#ffffff" fill-opacity="0.12"/>
    <text x="72" y="596" fill="#8f9692" font-size="18" font-family="Microsoft YaHei, sans-serif">CLIFF · Contextual Localization Integrated File Format</text>
    <text x="1128" y="596" text-anchor="end" fill="#73f0a4" font-size="18" font-family="Consolas, monospace">CLIFF ${version}</text>
  </svg>`;
}

async function render(name, data) {
  const svg = artwork(data);
  const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  await writeFile(path.join(outDir, `${name}.png`), png);
  return png.length;
}

await mkdir(outDir, { recursive: true });

const { t } = createSiteCatalog(readCatalogs());
let count = 0;
for (const locale of ["zh-CN", "en-US"]) {
  const lang = locale.split("-")[0];
  const prefix = lang === "en" ? "en-" : "";
  const url = lang === "en" ? "/en/" : "/";
  const tr = (key) => t(locale, key);
  await render(prefix + "default", {
    title: [tr("hero-title-1"), tr("hero-title-2")].join(prefix ? " " : "").replace(/\*([^*]+)\*/g, "$1"),
    description: tr("play-description"),
    kicker: "CLIFF " + latest + " · " + tr("site-nav-docs") + " / " + tr("site-nav-blog"),
  });
  count++;
  for (const [section, archive] of [
    ["docs", ""],
    ["docs", "1.1"],
    ["docs", "1.0"],
    ["blog", ""],
  ]) {
    const dir = path.join(root, "src/content", section, lang, archive);
    for (const file of await readdir(dir, { recursive: true })) {
      if (!file.endsWith(".mdx") || /^\d+\.\d+[\\/]/.test(file)) continue;
      const data = frontmatter(await readFile(path.join(dir, file), "utf8"));
      const slug = file.slice(0, -4).split(path.sep).join("/").replace(/\/index$/, "");
      if (section === "docs" && slug.includes("/api/")) continue; // Each SDK shares its API card.
      await render(prefix + section + "-" + (archive ? archive + "-" : "") + slug.replaceAll("/", "-"), {
        title: data.title,
        description: data.description,
        version: archive || slug.match(/^release-(\d+)-(\d+)$/)?.slice(1).join(".") || latest,
        kicker: section === "blog" ? tr("blog-name") : tr("docs-name") + " · " + tr("docs-" + data.section),
        footer: url + section + "/" + (archive ? archive + "/" : "") + slug + "/",
      });
      count++;
    }
  }
}
console.log("Generated", count, "Open Graph images in public/og/");
