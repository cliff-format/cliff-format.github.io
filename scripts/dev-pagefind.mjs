import { glob } from "node:fs/promises";
import { join, posix, sep } from "node:path";
import { createIndex } from "pagefind";

// Include each section's landing page as well as its published articles.
async function searchPaths(root) {
  const paths = new Set();
  for await (const file of glob("{docs,blog}/**/*.{md,mdx}", { cwd: join(root, "src/content") })) {
    const [section, language, ...slug] = file.replace(/\.mdx?$/, "").split(sep);
    if (section === "docs" && slug.at(-1) === "index") slug.pop();
    const base = language === "zh" ? "/" : `/${language}/`;
    const url = base + section + "/" + slug.map(encodeURIComponent).join("/") + "/";
    paths.add(posix.dirname(url) + "/");
    paths.add(url);
  }
  return [...paths];
}

// The static build indexes the rendered API pages. In dev, extract the same
// search records directly to avoid fetching thousands of pages on first search.
async function addApiRecords(index, server) {
  const { apiDirectory } = await server.ssrLoadModule("/src/lib/api/directory.ts");
  const { LOCALES } = await server.ssrLoadModule("/src/lib/locales.ts");
  const { docsHref, SDKS, VERSIONS } = await server.ssrLoadModule("/src/lib/routes.ts");
  for (const version of VERSIONS) for (const sdk of SDKS) {
    for (const locale of LOCALES) {
      const { pages } = await apiDirectory(sdk, locale, version);
      for (const page of pages) {
        for (const item of page.items) {
          for (const part of [item, ...item.methods]) {
            const title = item === part ? item.name : item.name + "." + (part.name === "call" ? "t" : part.name);
            const result = await index.addCustomRecord({
              url: docsHref(part.slug, locale, version), language: locale.toLowerCase(),
              meta: { title }, filters: { version: [version], sdk: [sdk] },
              content: [title, part.purpose, page.title, part.signature, part.result, part.example,
                ...part.args.map(a => a.meaning), ...part.fields.map(f => f.meaning)].join(" "),
            });
            if (result.errors.length) throw new Error(result.errors.join("\n"));
          }
        }
      }
    }
  }
}

async function buildIndex(server) {
  const origin = server.resolvedUrls.local[0] ?? server.resolvedUrls.network[0];
  const paths = await searchPaths(server.config.root);
  const { index, errors } = await createIndex();
  if (!index) throw new Error(errors.join("\n"));
  try {
    // Index the rendered HTML so language, version and exclusions match production.
    while (paths.length) {
      await Promise.all(paths.splice(0, 6).map(async url => {
        const response = await fetch(new URL(url, origin), { redirect: "error" });
        if (response.status === 404) {
          // Drafts have no public route.
          await response.body?.cancel();
          return;
        }
        if (!response.ok) throw new Error(`Pagefind: ${url} returned ${response.status}`);
        const result = await index.addHTMLFile({ url, content: await response.text() });
        if (result.errors.length) throw new Error(result.errors.join("\n"));
      }));
    }
    await addApiRecords(index, server);
    const result = await index.getFiles();
    if (result.errors.length) throw new Error(result.errors.join("\n"));
    return new Map(result.files.map(file => [file.path, file.content]));
  } finally {
    await index.deleteIndex();
  }
}

/** Serve a lazy, in-memory Pagefind bundle only during astro dev. */
export function setupDevSearch({ server }) {
  let bundle;
  server.watcher.on("all", (_, path) => {
    if (/\.(?:mdx?|astro|cliff)$/.test(path) || /[\\/]src[\\/](lib|data)[\\/]api[\\/]/.test(path)) bundle = undefined;
  });
  server.middlewares.use("/pagefind", async (req, res, next) => {
    const path = req.url.split("?")[0].slice(1);
    bundle ??= buildIndex(server);
    const pending = bundle;
    try {
      const file = (await pending).get(path);
      if (!file) return next();
      const type = path.endsWith(".js") ? "text/javascript"
        : path.endsWith(".json") ? "application/json" : "application/octet-stream";
      res.setHeader("Content-Type", type);
      res.setHeader("Cache-Control", "no-store");
      res.end(file);
    } catch (error) {
      if (bundle === pending) bundle = undefined;
      next(error);
    }
  });
}
