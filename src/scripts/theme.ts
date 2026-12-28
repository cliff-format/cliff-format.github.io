/** Theme persistence, button state, keyboard shortcut, and circular reveal. */
type Theme = "light" | "dark";

export function initTheme(): void {
  const root = document.documentElement;
  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const themeButtons = document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle], [data-theme-preview]");
  const chrome: Record<Theme, string> = { dark: "#0e0f10", light: "#f7f7f7" };
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const state: { theme: Theme } = { theme: root.dataset.theme === "light" ? "light" : "dark" };

  function store(theme: Theme): void {
    try {
      localStorage.setItem("cliff-theme", JSON.stringify({ theme }));
    } catch {
      // Storage can be unavailable in private modes; the theme still applies.
    }
  }

  function syncUi(): void {
    themeButtons.forEach(button => button.setAttribute("aria-pressed", String(state.theme === "dark")));
    if (themeMeta) themeMeta.content = chrome[state.theme];
  }

  function applyTheme(next: Theme): void {
    if (next === state.theme) return;
    state.theme = next;
    root.dataset.theme = next;
    syncUi();
  }

  function setTheme(next: Theme, origin: HTMLElement | null): void {
    if (next === state.theme) return;
    root.removeAttribute("data-theme-auto");
    store(next);
    const canTransition = !reduceMotion && typeof document.startViewTransition === "function" && origin !== null;
    if (!canTransition) {
      applyTheme(next);
      return;
    }

    const rect = origin.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const transition = document.startViewTransition(() => applyTheme(next));
    transition.ready
      .then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 620, easing: "cubic-bezier(.22, 1, .36, 1)", pseudoElement: "::view-transition-new(root)" },
        );
      })
      .catch(() => {});
  }

  themeButtons.forEach(themeButton => themeButton.addEventListener("click", () => {
    setTheme(state.theme === "dark" ? "light" : "dark", themeButton);
  }));

  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, [contenteditable]")) return;
    if (event.key === "t" || event.key === "T") {
      const visible = [...themeButtons].find(button => !button.hasAttribute("data-theme-preview") && button.getClientRects().length);
      setTheme(state.theme === "dark" ? "light" : "dark", visible ?? null);
    }
  });

  function followSystem(): void {
    if (root.hasAttribute("data-theme-auto")) applyTheme(system.matches ? "dark" : "light");
  }

  system.addEventListener("change", followSystem);
  followSystem();
  syncUi();
}
