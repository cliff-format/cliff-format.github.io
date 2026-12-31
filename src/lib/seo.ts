/** JSON-LD builders for search engines and social crawlers. */
import { LOCALES, localePath, t, type Locale } from "../i18n";
import { absoluteUrl, RELEASE, SITE_URL, blogHref, docsHref, type Version } from "./routes";

export type JsonLd = Record<string, unknown>;

const organizationId = `${SITE_URL}/#organization`;

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function organizationLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": organizationId,
    name: "CLIFF",
    url: `${SITE_URL}/`,
    logo: absoluteUrl("/logos/cliff-logo-light.svg"),
    sameAs: ["https://github.com/cliff-format"],
  };
}

export function websiteLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: "CLIFF",
    url: `${SITE_URL}/`,
    inLanguage: LOCALES,
    publisher: { "@id": organizationId },
  };
}

export function homePageLd(locale: Locale, name: string, description: string): JsonLd {
  const url = absoluteUrl(localePath(locale));
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${url}#webpage`,
    url,
    name,
    description,
    inLanguage: locale,
    isPartOf: { "@id": `${SITE_URL}/#website` },
  };
}

export function softwareLd(description: string): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareSourceCode",
    version: RELEASE,
    name: "CLIFF",
    alternateName: "Contextual Localization Integrated File Format",
    description,
    codeRepository: "https://github.com/cliff-format/cliff",
    programmingLanguage: ["JavaScript", "Python", "C#"],
    license: "https://opensource.org/license/mit",
    publisher: { "@id": organizationId },
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

interface ArticleInput {
  title: string;
  description: string;
  slug: string;
  publishedAt: string;
  updatedAt?: string;
  tags: string[];
  author: string;
  image?: string;
}

export function blogPostingLd(post: ArticleInput, locale: Locale): JsonLd {
  const url = absoluteUrl(blogHref(post.slug,locale));
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    url,
    mainEntityOfPage: url,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt ?? post.publishedAt,
    keywords: post.tags.join(", "),
    inLanguage: locale,
    author: { "@type": "Organization", name: post.author, url: `${SITE_URL}/` },
    publisher: { "@id": organizationId },
    image: absoluteUrl(post.image ?? `/og/blog-${post.slug}.png`),
  };
}

export function techArticleLd(doc: {
  title: string;
  description: string;
  slug: string;
  updatedAt: string;
  section: string;
  image: string;
}, locale: Locale, version: Version): JsonLd {
  const url = absoluteUrl(docsHref(doc.slug,locale,version));
  return {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: doc.title,
    description: doc.description,
    url,
    mainEntityOfPage: url,
    dateModified: doc.updatedAt,
    articleSection: doc.section,
    inLanguage: locale,
    author: { "@type": "Organization", name: t(locale,"blog-team"), url: `${SITE_URL}/` },
    publisher: { "@id": organizationId },
    image: absoluteUrl(doc.image),
    about: { "@type": "SoftwareSourceCode", name: "CLIFF", codeRepository: "https://github.com/cliff-format/cliff" },
  };
}

export function collectionPageLd(input: { name: string; description: string; path: string }, locale: Locale): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    inLanguage: locale,
    isPartOf: { "@id": `${SITE_URL}/#website` },
  };
}
