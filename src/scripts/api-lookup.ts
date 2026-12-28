interface ApiHit {
  id: string;
  href: string;
  page: number;
  label: string;
  signature: string;
}

// Previous editions shared a page for reference entries and guide sections.
const chapters: Record<string, string[]> = {
  core: ["cliff-formatcore", "选项和资源上限", "条目与继承", "options-and-resource-limits", "entries-and-inheritance",
    "读取与写入", "校验与异常", "模型与继承", "标识符与转换", "资源上限", "reading-and-writing", "resource-limits",
    "diagnostics-and-exceptions", "models-and-inheritance", "identifiers-and-conversion"],
  i18n: ["cliff-formati18n", "加载查询和写入", "icu-与-react", "load-query-and-write", "icu-and-react"],
  json: ["cliff-formatjson"],
  translate: ["cliff-formattranslate"],
  vite: ["cliff-formatvite"],
  CliffFormat: ["cliffformat", "读取选项与异常", "诊断与继承", "parse-options-and-exceptions", "diagnostics-and-inheritance"],
  "CliffFormat.I18n": ["cliffformati18n"],
  "CliffFormat.Converters": ["cliffformatconverters"],
  "CliffFormat.Generators": ["生成器与-cli", "generators-and-cli"],
};

for (const index of document.querySelectorAll<HTMLElement>("[data-api-overview]")) {
  const input = index.querySelector<HTMLInputElement>("input")!;
  const clear = index.querySelector<HTMLButtonElement>("[data-search-clear]")!;
  const count = index.querySelector<HTMLElement>("[data-api-count]")!;
  const status = index.querySelector<HTMLElement>("[role=status]")!;
  const sample = index.querySelector<HTMLButtonElement>("[data-api-sample]")!;
  const entries: ApiHit[] = JSON.parse(index.querySelector("[data-api-lookup]")!.textContent);
  const pages = Array.from(index.querySelectorAll<HTMLElement>(".api-module"), panel => ({
    panel, link: panel.querySelector<HTMLAnchorElement>("[data-api-module]")!,
    shortcuts: panel.querySelector<HTMLElement>(".api-shortcuts")!,
    hits: panel.querySelector<HTMLElement>(".api-hits")!,
    intro: panel.querySelector<HTMLElement>(".api-module-intro")!,
  }));

  function routeBookmark() {
    if (!location.hash) return;
    let id: string;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    if (document.getElementById(id)) return;
    const entry = entries.find(e => e.id === id);
    const page = entry ? pages[entry.page] : pages.find(p => chapters[p.link.dataset.apiModule!]?.includes(id));
    if (!page) return;
    const target = new URL(entry?.href ?? page.link.href, location.origin);
    target.search = location.search;
    if (!entry && !id.startsWith("cliff")) target.hash = id;
    location.replace(target);
  }
  window.addEventListener("hashchange", routeBookmark);
  routeBookmark();

  const sections = pages.map(({link}, i) => {
    const title = link.querySelector(".api-module-name")!.textContent.trim().toLowerCase();
    const records = entries.filter(entry => entry.page === i).map(entry => ({
      ...entry, labelKey: entry.label.toLowerCase(), signatureKey: entry.signature.toLowerCase(),
    }));
    return { title, records };
  });
  let firstMatch: HTMLAnchorElement | undefined;
  function update() {
    const q = input.value.trim().toLowerCase();
    let matches = 0;
    let exact: HTMLAnchorElement | undefined;
    firstMatch = undefined;
    clear.hidden = !input.value;
    pages.forEach(({panel, link, shortcuts, hits, intro}, i) => {
      const { title, records } = sections[i];
      const query = q.startsWith(title + ".") ? q.slice(title.length + 1) : q;
      const matchModule = title.includes(q) && !records.some(entry => entry.labelKey === query);
      const rows = matchModule ? records : records.filter(e => e.labelKey.includes(query) || e.signatureKey.includes(query));
      if (matchModule) firstMatch ??= link;
      panel.hidden = !rows.length;
      matches += rows.length;
      shortcuts.hidden = !matchModule;
      intro.hidden = !matchModule;
      hits.hidden = matchModule;
      hits.replaceChildren();
      if (matchModule) return;
      const rank = (entry: typeof rows[number]) => {
        const name = entry.labelKey.split("(")[0];
        if (name === query || name.endsWith("." + query)) return 0;
        return entry.labelKey.includes(query) ? 1 : 2;
      };
      for (const row of rows.sort((a,b) => rank(a) - rank(b))) {
        const a = document.createElement("a");
        a.href = row.href;
        a.textContent = row.label;
        a.title = row.signature;
        hits.append(a);
        firstMatch ??= a;
        if (rank(row) === 0) exact ??= a;
      }
    });
    if (exact) firstMatch = exact;
    count.textContent = String(matches);
    status.hidden = matches > 0;
  }
  input.addEventListener("input", update);
  input.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    if (input.value.trim()) firstMatch?.click();
  });
  for (const button of [clear, sample]) button.addEventListener("click", () => {
    input.value = button === sample ? sample.textContent : "";
    update();
    input.focus({preventScroll: true});
  });
  if (input.value) update();
}
