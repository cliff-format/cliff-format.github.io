import { pageLocale, localize, t } from "../i18n";
import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { getPosts } from "../lib/content";

export async function GET(context: APIContext) {
  const locale = pageLocale(context.url);
  const posts = await getPosts(locale);
  return rss({
    title: t(locale, "blog-name"),
    description: t(locale, "blog-description"),
    site: new URL(localize(locale, "/blog/"), context.site ?? "https://cliff-format.github.io"),
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: new Date(`${post.data.publishedAt}T00:00:00+08:00`),
      description: post.data.description,
      link: localize(locale, `/blog/${post.slug}/`),
      categories: post.data.tags.map((tag) => t(locale, "tag-" + tag)),
    })),
    customData: `<language>${locale}</language>`,
  });
}
