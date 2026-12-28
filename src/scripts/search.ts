/** Lazy Pagefind search inside a native modal dialog. */

declare const __SEARCH_BUILD__: string;

interface PagefindResultData {
  url: string;
  excerpt: string;
  meta?: { title?: string };
}

interface PagefindModule {
  init?: () => Promise<void>;
  options?: (options: { excerptLength?: number }) => Promise<void>;
  search: (
    query: string,
    options?: { filters: Record<string, string> },
  ) => Promise<{ results: { id: string; data: () => Promise<PagefindResultData> }[] }>;
}

let pagefindPromise: Promise<PagefindModule> | null = null;

function loadPagefind(): Promise<PagefindModule> {
  if (!pagefindPromise) {
    pagefindPromise = (async () => {
      const url = "/pagefind/pagefind.js";
      const module = (await import(/* @vite-ignore */ url)) as PagefindModule;
      await module.options?.({ excerptLength: 28 });
      await module.init?.();
      return module;
    })();
    pagefindPromise.catch(() => {
      pagefindPromise = null;
    });
  }
  return pagefindPromise;
}

export function initSearch(): void {
  const dialogNode = document.querySelector<HTMLDialogElement>("[data-search-dialog]");
  if (!dialogNode) return;
  const inputNode = dialogNode.querySelector<HTMLInputElement>("[data-search-input]");
  const clearButton = dialogNode.querySelector<HTMLButtonElement>("[data-search-clear]");
  const resultsNode = dialogNode.querySelector<HTMLOListElement>("[data-search-results]");
  const statusNode = dialogNode.querySelector<HTMLElement>("[data-search-status]");
  const hintNode = dialogNode.querySelector<HTMLElement>("[data-search-hint]");
  if (!inputNode || !clearButton || !resultsNode || !statusNode || !hintNode) return;

  const dialog: HTMLDialogElement = dialogNode;
  const input: HTMLInputElement = inputNode;
  const clear: HTMLButtonElement = clearButton;
  const results: HTMLOListElement = resultsNode;
  const status: HTMLElement = statusNode;
  const hint: HTMLElement = hintNode;
  const triggers = [...document.querySelectorAll<HTMLButtonElement>("[data-search-open]")];
  const labels = {
    empty: dialog.dataset.labelEmpty ?? "",
    error: dialog.dataset.labelError ?? "",
    loading: dialog.dataset.labelLoading ?? "",
  };
  // A dev server can rebuild the index without changing the build ID.
  const { version, sdk } = dialog.dataset;
  const scope = [__SEARCH_BUILD__, document.documentElement.lang, version ?? "all", sdk ?? "all"].join("/");
  const storageKey = "cliff-search";
  function recentQueries(): Map<string, PagefindResultData[]> {
    if (import.meta.env.DEV) return new Map();
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      if (saved?.scope === scope) return new Map(saved.entries);
    } catch {
      /* Storage is optional. */
    }
    return new Map();
  }
  const recent = recentQueries();
  const cache = new Map<string, Promise<PagefindResultData[]>>();
  function lookup(query: string) {
    const key = query.normalize("NFC");
    const hit = cache.get(key);
    if (hit) {
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }
    if (recent.has(key)) return Promise.resolve(recent.get(key)!);
    const request = loadPagefind().then(async (pagefind) => {
      const response = await pagefind.search(key, version ? { filters: sdk ? { version, sdk } : { version } } : undefined);
      const items = await Promise.all(
        response.results.slice(0, 8).map(async (item) => {
          const { url, excerpt, meta } = await item.data();
          return { url, excerpt, meta: { title: meta?.title } };
        }),
      );
      recent.set(key, items);
      if (recent.size > 8) recent.delete(recent.keys().next().value!);
      try {
        if (import.meta.env.PROD) {
          sessionStorage.setItem(storageKey, JSON.stringify({ scope, entries: [...recent] }));
        }
      } catch {
        /* In-memory cache still works. */
      }
      return items;
    });
    cache.set(key, request);
    if (cache.size > 32) cache.delete(cache.keys().next().value!);
    request.catch(() => {
      if (cache.get(key) === request) cache.delete(key);
    });
    return request;
  }

  let sequence = 0;
  let debounce = 0;

  function resetResults(): void {
    results.replaceChildren();
    status.removeAttribute("data-error");
    status.textContent = "";
    hint.hidden = false;
  }

  function resultItem(data: PagefindResultData): HTMLLIElement {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.className = "search-result";
    const destination = new URL(data.url, location.origin);
    if (destination.origin !== location.origin) throw new Error("Invalid search result URL");
    link.href = destination.href;

    const title = document.createElement("span");
    title.className = "search-result-title";
    title.textContent = data.meta?.title ?? data.url;

    const excerpt = document.createElement("span");
    excerpt.className = "search-result-excerpt";
    // Pagefind returns text from this site with <mark> around the match.
    for (const part of data.excerpt.split(/(<mark>.*?<\/mark>)/gs)) {
      const marked = part.startsWith("<mark>");
      const node = marked ? document.createElement("mark") : document.createTextNode("");
      node.textContent = (marked ? part.slice(6, -7) : part)
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&quot;", '"')
        .replaceAll("&#39;", "'")
        .replaceAll("&amp;", "&");
      excerpt.append(node);
    }

    link.append(title, excerpt);
    item.append(link);
    return item;
  }

  async function runSearch(query: string, ticket: number): Promise<void> {
    hint.hidden = true;
    results.replaceChildren();
    status.textContent = labels.loading;
    try {
      const items = await lookup(query);
      if (ticket !== sequence) return;
      if (items.length === 0) {
        status.textContent = labels.empty;
        return;
      }
      status.textContent = "";
      results.replaceChildren(...items.map(resultItem));
    } catch {
      if (ticket === sequence) {
        status.setAttribute("data-error", "");
        status.textContent = labels.error;
      }
    }
  }

  function openSearch(): void {
    if (dialog.open) return;
    input.value = "";
    clear.hidden = true;
    sequence += 1;
    resetResults();
    void loadPagefind().catch(() => {});
    dialog.showModal();
    input.focus();
  }

  function closeSearch(): void {
    if (dialog.open) dialog.close();
  }

  for (const trigger of triggers) trigger.addEventListener("click", openSearch);
  for (const field of document.querySelectorAll<HTMLElement>(".search-field")) {
    const query = field.querySelector<HTMLInputElement>("[data-search-input]");
    const reset = field.querySelector<HTMLButtonElement>("[data-search-clear]");
    if (!query || !reset) continue;
    query.addEventListener("input", () => { reset.hidden = !query.value; });
    reset.addEventListener("click", () => {
      query.value = "";
      query.focus();
      query.dispatchEvent(new Event("input", { bubbles: true }));
    });
    field.closest("[data-search-form]")?.addEventListener("submit", event => {
      event.preventDefault();
      openSearch();
      input.value = query.value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  dialog.querySelector<HTMLButtonElement>("[data-search-close]")?.addEventListener("click", closeSearch);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeSearch();
  });
  dialog.addEventListener("close", () => {
    sequence += 1;
    window.clearTimeout(debounce);
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    const links = [...(hint.hidden ? results : hint).querySelectorAll("a")];
    if (links.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      const current = links.indexOf(document.activeElement as HTMLAnchorElement);
      const next = current < 0 && event.key === "ArrowUp"
        ? links.length - 1
        : current + (event.key === "ArrowDown" ? 1 : -1);
      (next < 0 || next >= links.length ? input : links[next]).focus();
    }
    if (event.key === "Enter" && event.target === input && input.value.trim()) links[0]?.click();
    // A search input would otherwise swallow the first Escape to clear itself.
    if (event.key === "Escape" && !event.isComposing) {
      event.preventDefault();
      closeSearch();
    }
  });

  input.addEventListener("input", () => {
    status.removeAttribute("data-error");
    sequence += 1;
    const ticket = sequence;
    window.clearTimeout(debounce);
    const query = input.value.trim();
    if (!query) {
      resetResults();
      return;
    }
    hint.hidden = true;
    results.replaceChildren();
    status.textContent = labels.loading;
    if (cache.has(query.normalize("NFC")) || recent.has(query.normalize("NFC")))
      void runSearch(query, ticket);
    else debounce = window.setTimeout(() => void runSearch(query, ticket), 140);
  });

  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      if (!dialog.open && !triggers.some(trigger => trigger.getClientRects().length)) return;
      event.preventDefault();
      if (document.querySelector("dialog[open]:not([data-search-dialog])")) return;
      if (dialog.open) closeSearch();
      else openSearch();
    }
  });
}
