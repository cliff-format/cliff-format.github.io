import { t, type Locale } from "../../i18n";
import { docPaths, getDocs } from "../content";
import { docsHref, LATEST, SDKS, VERSIONS, type Sdk, type Version } from "../routes";
import { apiModules, sdkRelease, type ApiRecord } from "./index.mjs";

type Snapshot = Record<string, Record<string, string>>;
const snapshots = import.meta.glob<Snapshot>("../../data/api/*.json", { import: "default" });
const translations = import.meta.glob<Record<string, string>>("../../data/api-locales/*.json", { import: "default" });
const parsed = new Map<string, ReturnType<typeof apiModules>>();

const highlights: Record<string, string[]> = {
  core: ["parseTolerant", "parse_tolerant", "parse", "validate"],
  converter: ["from_po", "to_xliff", "from_json"],
  i18n: ["createI18n", "I18nOptions", "Catalog"],
  "i18n/lite": ["createI18n"],
  "i18n/react": ["useTranslation", "I18nProvider", "useI18n"],
  json: ["toCliJson", "fromFlatJson", "toJsonString"],
  translate: ["createDeepSeekTranslator", "TranslateOptions"],
  vite: ["cliff", "CliffPluginOptions", "scanCliffFiles"],
  CliffFormat: ["Cliff.ValidateTranslationSet", "Cliff.Parse", "CliffEntry"],
  "CliffFormat.I18n": ["CliffI18n", "CliffScope", "CliffMessageBuilder"],
  "CliffFormat.Converters": ["ResxExporter", "ResxImporter", "IResourceConverter"],
  "CliffFormat.Generators": ["CSharpCatalogGenerator", "JsonCatalogGenerator"],
  "CliffFormat.Authoring": ["CliffCatalogAttribute", "CliffMessageAttribute"],
  "CliffFormat.I18n.Generators": ["CliffKeyGenerator", "CliffKeyAnalyzer"],
  "CliffFormat.MSBuild": ["GenerateCliffResx", "GenerateCliffResx.Execute"],
};

export function memberLabel(item: { methods: ApiRecord[] }, member: ApiRecord) {
  const name = member.name === "call" ? "t" : member.name;
  return item.methods.some(m => m !== member && m.name === member.name)
    ? name + "(" + member.args.map(arg => arg.name).join(", ") + ")"
    : name;
}

async function buildDirectory(sdk: Sdk, locale: Locale, version: Version) {
  const en = locale !== "zh-CN";
  const release = sdkRelease(sdk, version);
  const key = [sdk, locale, version].join("/");
  if (!parsed.has(key)) {
    const snapshot = await snapshots[`../../data/api/${sdk}-${release}.json`]();
    const messages = en && locale !== "en-US"
      ? await translations[`../../data/api-locales/${locale}.json`]()
      : undefined;
    parsed.set(key, apiModules(sdk, snapshot, version, en, messages));
  }
  const groups = parsed.get(key)!;
  const docs = await getDocs(locale, version);
  const kinds = [
    "fn", "class", "dataclass", "exception", "struct", "record", "interface", "alias", "enum", "delegate", "value",
  ] as const;
  const href = (slug: string) => docsHref(slug, locale, version);
  const home = sdk + "/api";
  const pages = docs.filter(d => d.slug.startsWith(home + "/")).map(doc => {
    const data = groups.find(g => g.slug === doc.slug);
    if (!data || data.title !== doc.data.title) throw Error("API module mismatch: " + doc.id);
    const buckets = kinds.map(kind => ({
      kind, title: t(locale, "api-category-" + kind), id: "api-" + kind, items: data.items.filter(item => item.category === kind),
    })).filter(b => b.items.length > 0);
    if (buckets.flatMap(b => b.items).length !== data.items.length) throw Error("Unclassified API in " + doc.id);
    const quick = (highlights[data.group] ?? []).flatMap(name => {
      const [symbol, method] = name.split(".");
      const item = data.items.find(item => item.name === symbol);
      const part = method ? item?.methods.find(m => m.name === method) : item;
      return part ? [{ name, id: part.id }] : [];
    });
    return {
      ...data, doc, href: href(doc.slug), description: doc.data.description, buckets,
      quick, sample: quick[0]?.name ?? data.items[0].name,
      label: data.title.replace("@cliff-format/", ""),
    };
  });
  if (pages.length !== groups.length) throw Error("Missing API pages for " + sdk + " " + version);
  const links = new Map<string, string>();
  for (const page of pages) for (const item of page.items) {
    for (const part of [item, ...item.methods]) links.set(part.id, href(part.slug));
    for (const field of item.fields) if (field.id) links.set(field.id, href(item.slug) + "#" + field.id);
  }
  const entries = pages.flatMap(page => page.buckets.flatMap(bucket => bucket.items.flatMap(item =>
    [item, ...item.methods].map(part => {
      const member = part !== item;
      const name = member ? item.name + "." + memberLabel(item, part) : item.name;
      return { sdk, page, item, part, member, name, href: href(part.slug), kind: member ? "method" : bucket.kind } as const;
    }))));
  const byId = new Map(entries.map(entry => [entry.part.id, entry]));
  return { pages, entries, byId, links, release, home: href(home), sdk, version, locale };
}

export type ApiDirectory = Awaited<ReturnType<typeof buildDirectory>>;
export type ApiPage = ApiDirectory["pages"][number];
export type ApiEntry = ApiDirectory["entries"][number];

export function entryTitle(entry: ApiEntry, locale: Locale) {
  return t(locale, "api-title", { symbol: entry.name, kind: t(locale, "api-kind-" + entry.kind) });
}

export function entrySections(entry: ApiEntry, locale: Locale) {
  const { item, part, member } = entry;
  const sections = ["definition"];
  if (part.args.length || part.kind === "fn") sections.push("parameters");
  if (part.result) sections.push("returns");
  if (part.fields.length) sections.push("fields");
  if (!member && item.methods.length) sections.push("methods");
  sections.push("example");
  if (member && item.methods.some(m => m !== part && m.name === part.name)) sections.push("overloads");
  sections.push("see-also");
  return sections.map(slug => {
    const key = slug === "fields" && part.dataClass ? "data-fields" : slug;
    return { depth: 2, slug, text: t(locale, "api-section-" + key) };
  });
}

export function treeNodes(directory: ApiDirectory, current?: string) {
  return directory.pages.map(page => ({
    label: page.label, href: page.href, title: page.title,
    current: page.slug === current, open: page.slug === current,
    children: page.buckets.map((bucket, i) => ({
      label: bucket.title, open: page.buckets.length === 1 || (page.slug === current && i === 0),
      children: bucket.items.map(item => ({
        label: item.name, href: directory.links.get(item.id)!,
        children: [
          ...item.methods.map(method => ({
            label: memberLabel(item, method), href: directory.links.get(method.id)!,
          })),
          ...item.fields.flatMap(field => field.id ? [{
            label: field.name.replace(/^"|"$/g, ""), href: directory.links.get(field.id)!,
          }] : []),
        ],
      })),
    })),
  }));
}
// During development MDX may change without invalidating the SDK declarations.
const cache = new Map<string, Promise<ApiDirectory>>();
export function apiDirectory(sdk: Sdk, locale: Locale, version: Version) {
  if (import.meta.env.DEV) return buildDirectory(sdk, locale, version);
  const key = [sdk, locale, version].join("/");
  if (!cache.has(key)) cache.set(key, buildDirectory(sdk, locale, version));
  return cache.get(key)!;
}

// Keep guides in the content collection. Individual symbols inherit the module's
// edition and metadata without duplicating thousands of generated MDX files.
export async function referencePaths(locale: Locale) {
  const chapters = await docPaths(locale);
  const details = await Promise.all(VERSIONS.flatMap(version => SDKS.map(async sdk => {
    const directory = await apiDirectory(sdk, locale, version);
    const prefix = version === LATEST ? "" : version + "/";
    return directory.entries.map(({ page, part }) => ({
      params: { slug: prefix + part.slug },
      props: { doc: page.doc, apiId: part.id },
    }));
  })));
  return [...chapters, ...details.flat()];
}
