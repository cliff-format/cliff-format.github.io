<h1 align="center">CLIFF website</h1>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logos/cliff-wordmark-dark.svg">
    <img alt="CLIFF, the Contextual Localization Integrated File Format"
         src="public/logos/cliff-wordmark-light.svg" width="420">
  </picture>
</p>

<p align="center">
  <a href="https://cliff-format.github.io/en/">Website</a> ·
  <a href="https://cliff-format.github.io/en/docs/">Documentation</a> ·
  <a href="https://cliff-format.github.io/en/blog/">Blog</a>
</p>

This repository hosts the official website for CLIFF, the Contextual
Localization Integrated File Format. It provides an interactive introduction
with versioned guides, API references and articles in ten languages.
Astro builds static pages for GitHub Pages from CLIFF catalogs and MDX.

## Quick start

Use Node.js 24, which matches the deployment workflow, and the pnpm version
pinned in [package.json](package.json).

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open [the development site](http://localhost:4321/).

### Language selection and playback

On the first visit, the site keeps the requested URL. If the browser's
first supported language differs from the page language, a dialog offers
to switch before the film starts. Switching, keeping the current language
or using the language menu saves the choice. Close the dialog or press Esc
to dismiss suggestions for the rest of the tab session.

Chinese uses `/`. The other languages use `/en/`,
`/ja/`, `/ko/`, `/ar/`, `/es/`, `/fr/`, `/pt/`, `/ru/` and `/de/`.
Only visits to `/` without a fragment automatically follow a saved choice.
For example, with English saved, `/?t=light` opens `/en/?t=light`, while
`/#context` stays on the Chinese page and offers English. Switching keeps
the documentation version, query string and fragment.

The 60-second product film plays on the first homepage visit. Select
**Watch film** or append `#intro` to replay it. Use the pause button or
press Space to pause and resume. If the browser blocks autoplay with audio,
select the speaker icon to join the soundtrack at the current frame.
Select the skip icon or press Escape to open the overview immediately.
Chapter links, reduced motion, forced colors and `?static=1` bypass autoplay.

### UI reference

During development, open the [Chinese UI reference](http://localhost:4321/ui/)
or the [English UI reference](http://localhost:4321/en/ui/). Compare individual
controls and their variants, then see how they work together in
[composite examples](http://localhost:4321/en/ui/#patterns). Expand **View code**
to copy the Astro file that renders an example. The development server injects
both routes. Neither route ships in the static build.

Use the [glass comparison](http://localhost:4321/en/ui/#optics) to inspect
refraction and antialiasing. Select **Grid**, enable **Compare AA only**, and
move the background. Both panes bend the same lines. Pane B smooths the
edges while keeping the center sharp. Use **2×** to inspect the corners.
**View glass normals** shows the surface orientation on A. **View SDF
weights** shows where the Gaussian filter contributes to B.

Try both [dropdown layouts](http://localhost:4321/en/ui/#navigation) with
the pointer and keyboard. Check the first opening separately from later
openings. Leave motion enabled to check that the background keeps moving
while you drag a slider.

## Pages

| Area | English route | Chinese route |
| --- | --- | --- |
| Home and product film | `/en/` | `/` |
| CLIFF 1.2 documentation | `/en/docs/` | `/docs/` |
| CLIFF 1.1 archive | `/en/docs/1.1/` | `/docs/1.1/` |
| CLIFF 1.0 archive | `/en/docs/1.0/` | `/docs/1.0/` |
| Blog | `/en/blog/` | `/blog/` |
| Blog tags | `/en/blog/tag/<slug>/` | `/blog/tag/<slug>/` |
| Blog RSS | `/en/rss.xml` | `/rss.xml` |

The production build also serves `/sitemap-index.xml`, `/robots.txt`, public
share images under `/og/`, the Pagefind index under `/pagefind/`, and the
GitHub Pages fallback at `/404.html`. Each other language has a dedicated
error page such as `/en/404/`. Error pages skip language suggestions and
provide localized home, documentation and search controls.

## Repository layout

```text
src/
├── components/        # shared UI, article elements, and homepage sections
├── content/           # guides and articles in ten languages
├── content.config.ts  # collection schemas and loaders
├── dev/               # development-only UI reference and live examples
├── layouts/           # document shell, site layout, and documentation layout
├── lib/               # content queries, routes, SEO, and Lens Glass
├── locales/           # CLIFF resources for interface strings
├── pages/             # routes, RSS feeds, and 404 pages
├── scripts/           # browser behavior
├── styles/            # design tokens, material, typography, and layout
└── views/             # page templates shared by all languages
docs/                  # contributor references
assets/fonts/          # original Smiley Sans and Japanese and Korean supplements
public/                # fonts, logos, share images, and downloadable examples
scripts/               # static checks, browser tests, and asset generation
.github/workflows/     # GitHub Pages build and deployment
```

`BaseLayout` owns page metadata, theme setup, font preloads, and the background.
`SiteLayout` supplies the shared header and footer for the homepage and blog.
`DocsLayout` adds the documentation header and navigation. Query the content
collections through [src/lib/content.ts](src/lib/content.ts), and use
[src/lib/routes.ts](src/lib/routes.ts) for versioned and localized URLs.

## Author content

- Store guides in `src/content/docs/<language>/` and articles in
  `src/content/blog/<language>/`. Use the same slug in every language. Store CLIFF
  1.0 and 1.1 guides in the respective `1.0/` and `1.1/` subdirectories.
- For a guide, set `title`, `description`, `section`, `order`, and `updatedAt`.
  Choose `start`, `format`, `javascript`, `python`, `dotnet`, or `reference` for
  `section`. Keep each SDK in its own directory. For example,
  `javascript/index.mdx` opens at `/docs/javascript/` and `javascript/api.mdx`
  opens the SDK index at `/docs/javascript/api/`. Put the guide for each API module
  in its own file, such as `javascript/api/core.mdx`. Repeat this layout in each language and
  version. The directory controls the sidebar, adjacent pages and search scope.
  Keep links within the same language and specification version.
- For an article, set `title`, `description`, `publishedAt`, and `author`. Add
  `updatedAt`, `tags`, `featured`, or `draft` as needed. Use ASCII slugs for
  tags and define their display labels with `tag-<slug>` entries.
- Start article and guide body headings at level 2. The page template supplies
  the level-1 heading. Use trailing slashes for internal page links and the
  matching language prefix outside Chinese. The collection schema defines the accepted
  frontmatter in [src/content.config.ts](src/content.config.ts).
- Follow [Localize the interface](#localize-the-interface) to update labels,
  search prompts, and captions. Keep the original languages in code examples.
- Run `pnpm build:og` after changing a title, description, or tag that appears
  in a share image. Commit the resulting assets under `public/og/`.
- The site uses the complete Smiley Sans webfont and two supplemental faces.
  Run the browser tests after changing Japanese or Korean copy to check
  glyph coverage. See the [font guide](docs/style.md#fonts) for build instructions.

The film and overview share the entries in [play.cliff](public/examples/play.cliff)
and the benchmark counts in [scenes.ts](src/lib/scenes.ts). The build validates
the sample, checks the MF1 syntax error and verifies the corrected message.
The [inbox example](src/lib/film-inbox.ts) supplies the MF2 branches, toolbar
rules, width checks and review stages. The [Translation Kit chapter](https://cliff-format.github.io/en/#translation-kit)
shows agents translating the site in parallel. Download the [sample project](public/examples/site-kit.zip)
and read [how the agents share reviewed labels](https://cliff-format.github.io/en/blog/translation-kit/).
Follow the [setup guide](https://cliff-format.github.io/en/docs/translation-kit/).
The guide also uses the pending inbox at `/examples/inbox.pending.cliff`.
The site serves the validated final file at `/examples/inbox.cliff`. Open `/#compare` to compare excerpts for
the same Reply command in CLIFF, JSON, PO and XLIFF. Open `/#tokens` for
the separate ten-export benchmark and the UI translation study.
Scroll through context, file structure, checks, format comparison and delivery.
Select a step to jump directly to it. The message, inbox, benchmark and
Translation Kit examples advance while visible. Choose an option to stop
automatic playback or use the play button to resume it. Reduced motion and
`?static=1` keep the controls available without pinning or autoplay.
The browser animates the page elements and plays the original instrumental
[In Context](public/audio/in-context.mp3), generated with Sound.

## Localize the interface

Each of the ten locales has the same set of CLIFF 1.2 documents under
`src/locales/<locale>/<clan>.cliff`. Choose the clan that owns the text.

| Clan | Content |
| --- | --- |
| `site` | Navigation, metadata, language switcher, footer, and errors |
| `home` | Overview, interactive examples, and benchmark captions |
| `film` | Player controls, captions, and accessible summary |
| `search` | Site and SDK search |
| `docs` | Guide navigation, versions, and reading time |
| `api` | SDK categories, filters, reference headings, and example tabs |
| `blog` | Article lists, tags, sharing, and navigation |
| `ui` | Shared controls and component reference |

Use the JavaScript SDK to export catalogs. Do not edit the generated
`.cliff` files by hand. To update translations, put the changed messages
in a JSON object keyed by canonical ID or unique short ID. For example,
the following map changes a French search prompt.

```json
{ "cliff.search.docs.docs-search-sdk": "Rechercher dans la documentation {$sdk}" }
```

```sh
node scripts/add-locale.mjs fr-FR translations.json
node scripts/check-locales.mjs
```

For structural changes, use `readCatalogs()` and `exportCatalogs(documents)`
from [scripts/catalogs.mjs](scripts/catalogs.mjs). Update the document models
in memory. The exporter calls `i18n.files({ layout: "folder" })` to generate
the paths and contents. Register a new clan in [catalog.ts](src/lib/catalog.ts).

Keep the Chinese source and canonical ID in sync across languages. The Chinese
catalog uses source text and initial status. Omit its target. Supply and
review a target for every other locale before release. During development,
entries without a target fall back to English. An empty target is deliberate.

All documents declare `format: mf2`. Pass variables to complete messages, such
as `t(locale, "blog-posts", { count: posts.length })`. Use `.match` for plural
branches and `renderToParts()` for values that need HTML elements. Add sample
arguments for new dynamic messages to [check-locales.mjs](scripts/check-locales.mjs).

Use **透镜玻璃** in Chinese and **Lens Glass** in English for the site material.
Keep CLIFF, SDK package names and field identifiers such as `namespace`,
`clan` and `context` unchanged in code. Translate their meaning in prose.

## Update SDK references

The API pages pair hand-written examples and option descriptions with
searchable declarations from tagged SDK releases. All locales use the
same snapshots under `src/data/api/`. CLIFF 1.0 and 1.1 use JavaScript and
Python 0.2.1 and .NET 1.2.0. CLIFF 1.2 uses 0.3.0 and 1.3.0 respectively.

The Chinese and English API descriptions live in `src/lib/api/`. For the other
languages, translate each distinct English description in
`src/data/api-locales/<locale>.json`. Keep SDK names, parameter names,
operators and literal example output unchanged. The API renderer checks
that every description has a translation. Run `node scripts/check-content.mjs`
to check coverage before a full build.

The site uses TypeScript 7 with the Astro content mapper for type checks.
The snapshot reader and generator use the TypeScript 6 compiler API through
the `typescript-compiler` alias.

To refresh the snapshots, place `cliff-js`, `cliff-python` and `cliff-dotnet`
next to this checkout. Install the JavaScript SDK development dependencies
and make Python 3.11 or later available as `python`. Run
`node scripts/sync-api.mjs`. Pass an SDK name such as `dotnet` to refresh a single
SDK. The script reads Git tags without switching branches.
Review the declarations against the examples and defaults before changing
`sdkRelease` in `src/lib/api/index.mjs`. Everyday development and production builds
use the checked-in data and require no SDK checkouts.

Use the public package or namespace as the MDX title. For the filename, lowercase
the group key and replace dots and slashes with hyphens. Keep the SDK overview
in `api.mdx` and the module guides in `api/<module>.mdx`. Each guide starts
with a table of names and descriptions. The build generates an article for
each public symbol, method and overload. For example, the path for
`Cliff.ValidateTranslationSet` ends in `cliffformat/Cliff/ValidateTranslationSet/`.
Fields stay on their owning type. Preserve symbol IDs so bookmarks from the
earlier SDK and module indexes still work.

The sidebar uses the same `TreeMenu` control as the UI reference. Each SDK,
locale and edition shares a single navigation fragment across its detail pages.
Run `pnpm build` and `pnpm test` to check routes, search and examples in all
languages and editions.

## Build for GitHub Pages

Run `pnpm build` before previewing or publishing. Astro first renders complete
pages so Pagefind can index each translation and SDK version. Then
[pack-pages.mjs](scripts/pack-pages.mjs) groups documentation by language,
version and SDK. It moves repeated markup into shared, content-hashed assets.
The build compares each reconstructed layout with the original and checks
the full `dist/` directory against a 1 GB budget.

Each document keeps its URL, metadata and readable article in HTML. With
JavaScript enabled, the browser restores the navigation and full layout
before the original Astro scripts run. Without JavaScript, API pages show
a simplified reference with signatures, examples and links. Use
`pnpm build:astro` to inspect the original markup without indexing or packing.

Packing moves body scripts after the restored layout. Use an element ID
to find a script's target. The script's siblings can change during packing.
The first-paint check lets the layout and lens scripts run while delaying
the application modules and fonts.

## Development

| Command | Result |
| --- | --- |
| `pnpm check` | Run Astro and TypeScript diagnostics. |
| `pnpm build` | Render, index and pack the site into `dist/`. |
| `pnpm preview --port 4173` | Serve the built site on the port used by the browser tests. |
| `pnpm preview:phone` | Show a QR code and collect [film timings from a phone](docs/style.md#test-on-a-phone) on the local network. |
| `pnpm test` | Check locale coverage and built pages, including links, RSS, sitemap, hreflang, and SEO metadata. Run it after the build. |
| `pnpm test:locales` | Test API language switching, search and mobile layout in all ten languages. |
| `pnpm test:browser` | Test language selection, first visits, playback, [homepage chapters](docs/style.md#homepage-chapters), search, reading progress, theme controls, mobile navigation and glass components. |
| `pnpm test:ui` | Check both development catalogs in Edge. Start `pnpm dev` first. Set `PORT` if the server uses a port other than 4321. |
| `pnpm measure:ui` | Measure loading, idle CPU and scrolling on the development catalog. |
| `pnpm measure:film` | Measure the first frame and frame intervals during the [homepage film](docs/style.md#measure-film-playback). |
| `node scripts/measure-glass.mjs` | Compare edge smoothing and pixel error against a 6× reference render. |
| `node scripts/measure-drag.mjs` | Measure menu and slider frame intervals and check that background text keeps moving. |
| `pnpm measure:scroll` | Measure scrolling in a production preview. See [the rendering checks](docs/style.md#measure-scrolling). |
| `pnpm build:og` | Generate the static social share images from content metadata. |

Keep the appropriate server running in a separate terminal.

- Use `pnpm dev` on port 4321 for `test:ui`, `measure:ui` and the
  [glass benchmarks](docs/style.md#measure-glass-and-menu-motion).
- After `pnpm build`, use `pnpm preview --port 4173` for `test:locales`,
  `test:browser`, `measure:film` and `measure:scroll`.

If you choose another port, set `PORT` in the terminal that runs the checks.

Install Microsoft Edge before running browser checks. The frozen install includes
Playwright. To override it, set `PLAYWRIGHT_PATH` to the absolute path of a
Playwright module.

Pagefind indexes only the content marked with `data-pagefind-body`. During
development, the site builds an in-memory index the first time search requests
it and refreshes the index after content changes. The UI check requests
the index before timing the search dialog. The production index ships
with the static build. Documentation search stays within the selected
specification version.

The localized layouts emit canonical and alternate-language links, social
metadata, and structured data. Deployment uses the checked-in share images.

### Update dependencies

Run `pnpm outdated` and `pnpm audit` from the site directory. The outdated
report lists the TypeScript 6 compiler alias under the name `typescript`.
Keep the alias on 6.x while the snapshot scripts use its compiler API.

The workspace pins the CSS selector packages used by SVGO 4.1.0 to avoid
vulnerable versions of `domutils` and `css-what`. When upgrading SVGO, check
whether its own dependency ranges include the fixes. Remove redundant
overrides, then refresh the lockfile.

### Verify a release

Run the following commands from a clean checkout. The build checks the
size of the packed site, and the tests read the files in `dist/`.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm build
pnpm test
node --test scripts/indexnow.test.mjs
pnpm preview --port 4173
```

While the preview runs, run `pnpm test:locales` and `pnpm test:browser` in
a second terminal.

Pushing to `main` triggers the [deployment workflow](.github/workflows/deploy.yml).
It runs the build and static checks, then publishes `dist/` to GitHub Pages.
Run the browser checks locally before merging.

### Notify search engines

Keep the Google, Bing, and Yandex verification tags in the root homepage.
Submit `https://cliff-format.github.io/sitemap-index.xml` to each service.

To enable [IndexNow](https://www.indexnow.org/documentation), set the
`INDEXNOW_KEY` repository secret to 32 random lowercase hexadecimal characters.
The workflow publishes the required verification file and a public
`/indexnow-pages.json` manifest of sitemap paths and content hashes.
The first deployment announces the localized homepages. Later deployments
compare the previous and current manifests and submit only new, changed,
or removed URLs after the new revision is live.

Run `node --test scripts/indexnow.test.mjs` to test without sending requests.
Check the Deploy log for submission results. A notification failure does
not roll back the site or replay failed batches on the next deployment.

## References

- [Site design and component guide](docs/style.md)
- [CLIFF specification](https://github.com/cliff-format/cliff/blob/main/spec/cliff-1.2.0.md)
- [JavaScript and TypeScript SDK](https://github.com/cliff-format/cliff-js)
- [Python SDK](https://github.com/cliff-format/cliff-python)
- [.NET SDK](https://github.com/cliff-format/cliff-dotnet)
- [Font and wordmark notices](public/fonts/NOTICE.md)
