import { getCollection, type CollectionEntry } from "astro:content";
import { LATEST, SDKS, VERSIONS, type Sdk, type Version } from "./routes";
import { DEFAULT_LOCALE, t, type Locale } from "../i18n";

const DOC_SECTION_ORDER = ["start", "format", "reference", ...SDKS];

export type DocEntry = CollectionEntry<"docs"> & { slug: string };
export type BlogEntry = CollectionEntry<"blog"> & { slug: string };
const published = new Map<string, DocEntry[]>();

export async function getDocs(
  locale: Locale = DEFAULT_LOCALE,
  version: Version = LATEST,
): Promise<DocEntry[]> {
  const folder = locale.split("-")[0] + "/" + (version === LATEST ? "" : version + "/");
  if (import.meta.env.PROD && published.has(folder)) return published.get(folder)!;
  const docs = await getCollection("docs", ({ data }) => !data.draft);
  const sorted = docs
    .filter((doc) => doc.id.startsWith(folder) && !VERSIONS.some(v => doc.id.startsWith(folder + v + "/")))
    .map((doc) => ({ ...doc, slug: doc.id.slice(folder.length).replace(/\/index$/, "") }))
    .sort((a, b) => DOC_SECTION_ORDER.indexOf(a.data.section) - DOC_SECTION_ORDER.indexOf(b.data.section)
      || a.data.order - b.data.order);
  if (import.meta.env.PROD) published.set(folder, sorted);
  return sorted;
}

export async function docPaths(locale: Locale) {
  const editions = await Promise.all(VERSIONS.map(async version => {
    const prefix = version === LATEST ? "" : version + "/";
    return (await getDocs(locale, version)).map(doc => ({
      params: { slug: prefix + doc.slug }, props: { doc },
    }));
  }));
  return editions.flat();
}

export function directoryDocs(docs: DocEntry[], sdk?: Sdk) {
  return docs.filter(doc => SDKS.find(id => doc.data.section === id) === sdk);
}

export function groupDocs(docs: DocEntry[], locale: Locale) {
  return DOC_SECTION_ORDER.map((id) => ({
    name: t(locale, "docs-" + id),
    docs: docs.filter((doc) => doc.data.section === id),
  })).filter((group) => group.docs.length);
}

export function docNeighbors(docs: DocEntry[], slug: string): { previous?: DocEntry; next?: DocEntry } {
  const index = docs.findIndex((doc) => doc.slug === slug);
  if (index < 0) return {};
  return { previous: docs[index - 1], next: docs[index + 1] };
}

export async function getPosts(locale: Locale = DEFAULT_LOCALE): Promise<BlogEntry[]> {
  const folder = locale.split("-")[0];
  const posts = await getCollection("blog", ({ data }) => !data.draft);
  return posts
    .filter((post) => post.id.startsWith(`${folder}/`))
    .map((post) => ({ ...post, slug: post.id.slice(folder.length + 1) }))
    .sort((a, b) => b.data.publishedAt.localeCompare(a.data.publishedAt));
}

export function tagIndex(posts: BlogEntry[], locale: Locale) {
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.data.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .map(([slug, count]) => ({ slug, count, label: t(locale, "tag-" + slug) }))
    .sort((a, b) => b.count - a.count);
}

/** Rough reading time from CJK characters and Latin words. */
export function readingMinutes(entry: { body?: string }): number {
  const body = entry.body ?? "";
  const ideographs = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
  const characters = body.match(ideographs)?.length ?? 0;
  const words = body.replace(ideographs, " ").match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}_-]*/gu)?.length ?? 0;
  return Math.max(1, Math.round(characters / 320 + words / 220));
}

export function formatDate(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Shanghai",
  }).format(new Date(`${date}T00:00:00+08:00`));
}

export function relatedPosts(post: BlogEntry, posts: BlogEntry[], limit = 2): BlogEntry[] {
  const tags = new Set(post.data.tags);
  return posts
    .filter((other) => other.slug !== post.slug)
    .map((other) => ({
      entry: other,
      shared: other.data.tags.filter((tag) => tags.has(tag)).length,
    }))
    .sort((a, b) => b.shared - a.shared || b.entry.data.publishedAt.localeCompare(a.entry.data.publishedAt))
    .slice(0, limit)
    .map(({ entry }) => entry);
}
