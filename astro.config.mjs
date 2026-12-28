// @ts-check
import { defineConfig } from "astro/config";
import { statSync } from "node:fs";
import mdx from "@astrojs/mdx";
import { satteri } from "@astrojs/markdown-satteri";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { cliff } from "@cliff-format/vite";
import { shikiConfig } from "./src/lib/syntax.mjs";

const oldChapters = [
  "javascript/web", "javascript/tools", "javascript/api",
  "python/conversion", "python/api",
  "dotnet/runtime", "dotnet/conversion", "dotnet/build", "dotnet/api",
];
const redirects = Object.fromEntries(["", "/en"].flatMap(prefix => [
  [prefix + "/blog/glossary-as-output/", prefix + "/docs/glossary/"],
  [prefix + "/blog/icu-inside-quotes/", prefix + "/docs/icu/"],
  [prefix + "/blog/toolchain-map/", prefix + "/docs/javascript/web/"],
  ...["", "1.0/", "1.1/"].flatMap(edition => oldChapters.map(chapter => {
    const base = prefix + "/docs/" + edition;
    return [base + chapter.replace("/", "-") + "/", base + chapter + "/"];
  })),
]));

// The site is an organization page: it owns the root of cliff-format.github.io,
// so `base` stays "/" and every absolute URL is built from `site`.
export default defineConfig({
  site: "https://cliff-format.github.io",
  // Keep inspector annotations out of performance runs. Set CLIFF_TOOLBAR=1 to inspect.
  devToolbar: { enabled: process.env.CLIFF_TOOLBAR === "1" },
  trailingSlash: "always",
  redirects,
  integrations: [
    mdx(),
    {
      name: "cliff-ui-reference",
      hooks: {
        "astro:config:setup"({ command, injectRoute }) {
          if (command !== "dev") return;
          for (const pattern of ["/ui", "/en/ui"]) {
            injectRoute({ pattern, entrypoint: "./src/dev/Reference.astro" });
          }
        },
      },
    },
    {
      name: "cliff-dev-navigation",
      hooks: {
        "astro:server:setup"({ server: { ws, watcher, config, environments } }) {
          const appStyle = (file = "") => /[\\/]src[\\/]styles[\\/].+\.css$/.test(file);
          // Vite buffers a full reload for the next connection when the
          // last tab is closed. New tabs already receive the latest HTML.
          ws.send = new Proxy(ws.send, {
            apply(send, receiver, args) {
              const message = args[0];
              if (message?.type === "full-reload" &&
                (!ws.clients.size || appStyle(message.triggeredBy) || message.triggeredBy?.endsWith(".d.ts"))) return;
              return Reflect.apply(send, receiver, args);
            },
          });
          // An inline sheet has no link for Vite to refresh on a CSS edit.
          // Drop the compiled entry and the SSR runner's evaluated export
          // when Tailwind expands a nested @import into app.css.
          const entry = config.root.replaceAll("\\", "/") + "/src/styles/app.css";
          watcher.on("change", file => {
            if (!appStyle(file)) return;
            for (const env of Object.values(environments)) {
              for (const mod of env.moduleGraph.getModulesByFile(entry) ?? []) {
                env.moduleGraph.invalidateModule(mod);
              }
              const evaluated = Reflect.get(env, "runner")?.evaluatedModules;
              if (!evaluated) continue;
              for (const mod of evaluated.getModulesByFile(entry) ?? []) evaluated.invalidateModule(mod);
            }
            if (ws.clients.size) ws.send("cliff:styles", Date.now());
          });
        },
      },
    },
    {
      name: "cliff-dev-search",
      hooks: {
        "astro:config:setup"({ addWatchFile }) {
          addWatchFile(new URL("./scripts/dev-pagefind.mjs", import.meta.url));
        },
        async "astro:server:setup"(options) {
          // Node caches config imports across Astro's in-place server restarts.
          const search = new URL("./scripts/dev-pagefind.mjs", import.meta.url);
          search.searchParams.set("v", String(statSync(search).mtimeMs));
          const { setupDevSearch } = await import(search.href);
          setupDevSearch(options);
        },
      },
    },
    sitemap({
      filter(page) {
        const { pathname } = new URL(page);
        return !/^\/(?:og|pagefind|api-navigation)\//.test(pathname)
          && !/\/404(?:\.html|\/)?$/.test(pathname)
          && !(pathname in redirects);
      },
    }),
  ],
  vite: {
    // Astro emits these cursor endpoints after Vite processes the stylesheet.
    build: { rolldownOptions: { external: [/^\/cursors\/light\/[\w-]+\.svg$/] } },
    define: { __SEARCH_BUILD__: JSON.stringify(Date.now().toString(36)) },
    plugins: [tailwindcss(), cliff({ dirs: ["src/locales"], dts: "src/cliff.d.ts" })],
  },
  build: {
    inlineStylesheets: "auto",
  },
  markdown: {
    // Only direct children of an ordered list need a glass counter.
    processor: satteri({
      hastPlugins: [{
        name: "prose-steps",
        element: {
          filter: ["ol"],
          visit(list, ctx) {
            for (const item of list.children) {
              if (item.type === "element" && item.tagName === "li") ctx.setProperty(item, "data-prose-step", "true");
            }
          },
        },
      }],
    }),
    shikiConfig,
  },
});
