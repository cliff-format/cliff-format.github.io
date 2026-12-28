/** Site-wide route helpers and canonical URLs. */
import { DEFAULT_LOCALE, LOCALES, localize, localePath, type Locale } from "../i18n";

export const SITE_URL = "https://cliff-format.github.io";

export const DOCS_ROOT = "/docs/";
export const BLOG_ROOT = "/blog/";

export const LATEST = "1.2";
export const RELEASE = LATEST + ".0";
export const VERSIONS = ["1.0", "1.1", LATEST] as const;
export const SDKS = ["javascript", "python", "dotnet"] as const;
export type Sdk = (typeof SDKS)[number];
export function docSdk(url: URL): Sdk | undefined {
  return SDKS.find(sdk => url.pathname.includes(`/${sdk}/`));
}
export type Version = (typeof VERSIONS)[number];
export function docVersion(url: URL): Version {
  return VERSIONS.find(version => url.pathname.includes(`/docs/${version}/`)) ?? LATEST;
}

export function docsHref(slug = "", locale: Locale = DEFAULT_LOCALE, version: Version = LATEST): string {
  const root = localize(locale, DOCS_ROOT) + (version === LATEST ? "" : version + "/");
  return root + (slug ? slug + "/" : "");
}

export function blogHref(slug = "", locale: Locale = DEFAULT_LOCALE): string {
  return localize(locale, BLOG_ROOT) + (slug ? slug + "/" : "");
}

export function blogTagHref(tagSlug: string, locale: Locale = DEFAULT_LOCALE): string {
  return blogHref("tag/" + tagSlug, locale);
}

export function absoluteUrl(path = "/"): string {
  return new URL(path, SITE_URL).href;
}

export function homeAlternates(): { hrefLang: string; href: string }[] {
  return [
    ...LOCALES.map((locale) => ({ hrefLang: locale, href: absoluteUrl(localePath(locale)) })),
    { hrefLang: "x-default", href: absoluteUrl(localePath(DEFAULT_LOCALE)) },
  ];
}

export type NavSection = "home" | "docs" | "blog";
