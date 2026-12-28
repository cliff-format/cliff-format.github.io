interface LookupItem {
  id: string;
  name: string;
  href: string;
  signature: string;
}

for (const index of document.querySelectorAll<HTMLElement>("[data-api-index]")) {
  const filter = index.querySelector<HTMLElement>("[data-api-filter]")!;
  const input = filter.querySelector<HTMLInputElement>("input")!;
  const clear = filter.querySelector<HTMLButtonElement>("[data-search-clear]")!;
  const sample = filter.querySelector<HTMLButtonElement>("[data-api-sample]")!;
  const count = filter.querySelector<HTMLElement>("[data-api-count]")!;
  const empty = filter.querySelector<HTMLElement>("[role=status]")!;
  const entries: (LookupItem & { members: LookupItem[] })[] =
    JSON.parse(index.querySelector("[data-api-rows]")!.textContent);
  const links = new Map(entries.flatMap(item => [item, ...item.members].map(m => [m.id, m.href] as const)));

  function bookmark() {
    const href = links.get(location.hash.slice(1));
    if (!href) return;
    const target = new URL(href, location.origin);
    target.search = location.search;
    location.replace(target);
  }
  bookmark();
  window.addEventListener("hashchange", bookmark);

  const groups = [...index.querySelectorAll<HTMLElement>("[data-api-group]")].map(group => ({
    group, rows: [...group.querySelectorAll<HTMLElement>("[data-api-symbol]")].map(row => {
      const item = entries.find(e => e.id === row.dataset.apiSymbol)!;
      return { row, item, extra: row.querySelector(".api-member-links")!,
        text: (row.textContent + " " + item.signature).toLowerCase() };
    }),
  }));
  let first: string | undefined;
  function update() {
    const query = input.value.trim().toLowerCase();
    clear.hidden = !input.value;
    first = undefined;
    let exact: string | undefined;
    let total = 0;
    for (const { group, rows } of groups) {
      let visible = 0;
      for (const { row, item, extra, text } of rows) {
        const name = item.name.toLowerCase();
        const match = text.includes(query);
        extra.replaceChildren();
        if (query && name !== query) for (const member of item.members) {
          const memberName = member.name.toLowerCase();
          const qualified = name + "." + memberName;
          if (!qualified.includes(query) && !member.signature.toLowerCase().includes(query)) continue;
          if (memberName === query || qualified === query) exact ??= member.href;
          const link = document.createElement("a");
          link.href = member.href;
          link.textContent = member.name;
          extra.append(link);
        }
        row.hidden = !match && !extra.childElementCount;
        if (row.hidden) continue;
        if (query === name) exact = item.href;
        first ??= match ? item.href : extra.querySelector("a")!.href;
        visible++;
      }
      group.hidden = visible === 0;
      total += visible;
    }
    first = exact ?? first;
    count.textContent = String(total);
    empty.hidden = total > 0;
  }
  if (input.value) update();
  input.addEventListener("input", update);
  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.isComposing && input.value.trim() && first) {
      event.preventDefault();
      location.assign(first);
    }
  });
  for (const button of [clear, sample]) button.addEventListener("click", () => {
    input.value = button === sample ? sample.textContent : "";
    update();
    input.focus({ preventScroll: true });
  });
}

// Fields are documented on the owning type. Keep a field selected across
// editions only when that version of the type still declares it.
if (document.querySelector("[data-api-detail]")) {
  const switches = document.querySelectorAll<HTMLAnchorElement>(
    "[data-version-rail] a[data-version], #lang-menu a[hreflang], #mobile-lang-menu a[hreflang]"
  );
  function keepField() {
    const id = location.hash.slice(1);
    const field = document.getElementById(id)?.hasAttribute("data-api-field");
    for (const a of switches) {
      const present = !a.dataset.version || a.dataset.availableFields?.split(" ").includes(id);
      a.hash = field && present ? id : "";
    }
  }
  window.addEventListener("hashchange", keepField);
  keepField();
}
