import { mountTrack } from "./controls";

// Render the shared TreeMenu markup once per edition. The module index stays
// accessible in the sidebar when a reader is offline or scripts are disabled.
async function attachDirectory(tree: HTMLElement) {
  const menu = tree.querySelector<HTMLElement>(".kit-tree")!;
  const filter = tree.closest(".docs-sidebar-sticky")!.querySelector<HTMLElement>("[data-tree-search]")!;
  if (tree.dataset.apiTree) {
    try {
      const response = await fetch(tree.dataset.apiTree);
      if (!response.ok) throw Error("Missing API directory");
      const fragment = document.createElement("template");
      fragment.innerHTML = await response.text();
      // The standalone navigation response is noindex. Keep its metadata out of the article.
      fragment.content.querySelector('meta[name="robots"]')?.remove();
      if (!fragment.content.querySelector(".tree-branch")) throw Error("Invalid API directory");
      menu.replaceChildren(fragment.content);
    } catch {
      filter.hidden = true;
      return;
    }
  }
  const nav = tree.closest<HTMLElement>(".docs-nav")!;
  const input = filter.querySelector<HTMLInputElement>("input")!;
  const clear = filter.querySelector<HTMLButtonElement>("[data-search-clear]")!;
  const empty = filter.querySelector<HTMLElement>("[role=status]")!;
  const children = ":scope > .tree-children > ";
  const modules = Array.from(menu.querySelectorAll<HTMLDetailsElement>(":scope > details"), page => ({
    page,
    link: page.querySelector<HTMLAnchorElement>("a")!,
    count: page.querySelector(".tree-count")!,
    title: page.querySelector("a")!.title.toLowerCase(),
    categories: Array.from(page.querySelectorAll<HTMLDetailsElement>(children + "details"), category => ({
      category,
      count: category.querySelector(".tree-count")!,
      rows: Array.from(category.querySelectorAll<HTMLElement>(children + "details, " + children + ".vertical-track a"), item => ({
        item,
        link: item instanceof HTMLAnchorElement ? item : item.querySelector<HTMLAnchorElement>("summary a")!,
        label: (item.querySelector("summary a") ?? item).textContent.trim().toLowerCase(),
        count: item.querySelector(".tree-count"),
        members: Array.from(item.querySelectorAll<HTMLAnchorElement>(".vertical-track a"), a => ({
          link: a, label: a.textContent.toLowerCase(),
        })),
      })),
    })),
  }));
  const initial = new Map<HTMLDetailsElement, boolean>();
  let firstHit: HTMLAnchorElement | undefined;
  filter.inert = false;
  const branches = [...tree.querySelectorAll("details")];
  function update() {
    const q = input.value.trim().toLowerCase();
    clear.hidden = !input.value;
    if (q && !initial.size) for (const el of branches) initial.set(el, el.open);
    let any = false;
    firstHit = undefined;
    let exact: HTMLAnchorElement | undefined;
    for (const {page, title, link, categories, count: pageCount} of modules) {
      const all = !q || title.includes(q);
      const query = q.startsWith(title + ".") ? q.slice(title.length + 1) : q;
      if (all) firstHit ??= link;
      if (title === q) exact = link;
      let showPage = false;
      for (const {category, count, rows} of categories) {
        let visible = 0;
        for (const {item, label, members, link: symbol, count: memberCount} of rows) {
          const matches = all || label.includes(query);
          if (matches) firstHit ??= symbol;
          if (label === query) exact ??= symbol;
          let child = false;
          for (const member of members) {
            const full = label + "." + member.label;
            const hit = full.includes(query);
            member.link.hidden = !matches && !hit;
            if (hit && !matches) {
              child = true;
              firstHit ??= member.link;
              if (full === query || member.label === query) exact ??= member.link;
            }
          }
          if (memberCount) memberCount.textContent = String(members.filter(m => !m.link.hidden).length);
          item.hidden = !matches && !child;
          if (item instanceof HTMLDetailsElement && q) item.open = child;
          if (!item.hidden) visible++;
        }
        count.textContent = String(visible);
        category.hidden = !visible;
        if (q) category.open = !!visible;
        if (visible) showPage = true;
      }
      page.hidden = !showPage;
      pageCount.textContent = String(categories.filter(c => !c.category.hidden).length);
      if (q) page.open = showPage;
      if (showPage) any = true;
    }
    if (exact) firstHit = exact;
    empty.hidden = any;
    if (!q) {
      for (const [branch, state] of initial) branch.open = state;
      initial.clear();
    }
  }
  function reset() {
    input.value = "";
    update();
    input.focus({preventScroll: true});
  }
  input.addEventListener("input", () => {
    update();
    if (!input.value.trim()) return;
    // Keep the matching tree in view when filtering from the guide list.
    nav.scrollTop += tree.getBoundingClientRect().top - nav.getBoundingClientRect().top - 20;
  });
  clear.addEventListener("click", reset);
  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.isComposing && input.value.trim()) {
      event.preventDefault();
      firstHit?.click();
    }
  });

  function position() {
    const current = tree.querySelector<HTMLElement>('[aria-current="location"]') ??
      tree.querySelector<HTMLElement>('[aria-current="page"]');
    if (!current || !nav.clientHeight || !current.getClientRects().length) return;
    const bounds = nav.getBoundingClientRect();
    const row = current.getBoundingClientRect();
    if (row.top < bounds.top + 35 || row.bottom > bounds.bottom - 35) {
      nav.scrollTop += row.top - bounds.top - (bounds.height - row.height) / 2;
    }
  }
  function mark() {
    tree.querySelector('[aria-current="location"]')?.removeAttribute("aria-current");
    const find = (path: string) => menu.querySelector<HTMLAnchorElement>('a[href="' + CSS.escape(path) + '"]');
    const active = location.hash && find(location.pathname + location.hash);
    const selected = active || (tree.dataset.apiTree ? find(location.pathname) : null);
    if (selected) {
      if (input.value && selected.closest("[hidden]")) {
        input.value = "";
        update();
      }
      selected.setAttribute("aria-current", "location");
      for (let p = selected.parentElement; p && p !== tree; p = p.parentElement) {
        if (p instanceof HTMLDetailsElement) p.open = true;
      }
    }
    if (selected || !location.hash) position();
  }
  window.addEventListener("hashchange", mark);
  document.getElementById("docs-navigation")?.addEventListener("toggle", position);
  mark();
  if (input.value) update();
  if (tree.dataset.apiTree) menu.querySelectorAll<HTMLElement>("[data-track]").forEach(mountTrack);
}
// The mobile drawer moves the same navigation element between containers.
for (const tree of document.querySelectorAll<HTMLElement>("[data-api-tree]")) void attachDirectory(tree);
