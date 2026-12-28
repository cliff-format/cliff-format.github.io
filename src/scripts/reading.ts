/** Reading progress and the active table-of-contents entry on long-form pages. */
export function initReading(): void {
  const progress = document.querySelectorAll<HTMLElement>("[data-reading-progress]");
  const tocLinks = [...document.querySelectorAll<HTMLAnchorElement>("[data-article-toc] a[href^='#']")];
  const chapters = [...document.querySelectorAll<HTMLAnchorElement>("[data-chapters] a[href^='#']")];
  const sections = chapters.map((link) => ({ link, section: document.getElementById(link.hash.slice(1)) }));
  if (!progress.length && tocLinks.length === 0 && !sections.length) return;

  const targets = tocLinks
    .map((link) => {
      let id = link.hash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {}
      return { link, target: document.getElementById(id) };
    })
    .filter((item): item is { link: HTMLAnchorElement; target: HTMLElement } => item.target !== null);

  let frame = 0;
  function markCurrent(link: HTMLAnchorElement, active: boolean): void {
    if (active === link.hasAttribute("aria-current")) return;
    if (active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
  function update(): void {
    frame = 0;
    const max = progress.length ? document.documentElement.scrollHeight - innerHeight : 0;
    const ratio = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    let chapter: HTMLAnchorElement | undefined;
    for (const { link, section } of sections) {
      if (section && section.getBoundingClientRect().top <= innerHeight * 0.35) chapter = link;
    }
    const line = Math.max(120, innerHeight * 0.28);
    let current = targets[0]?.target;
    for (const item of targets) {
      if (item.target.getBoundingClientRect().top <= line) current = item.target;
    }
    // Finish reading geometry before changing the active lenses or progress.
    progress.forEach(bar => bar.style.setProperty("--reading-progress", ratio.toFixed(4)));
    for (const link of chapters) markCurrent(link, link.hash === chapter?.hash);
    for (const { link, target } of targets) {
      markCurrent(link, target === current);
    }
  }

  function schedule(): void {
    if (frame === 0) frame = requestAnimationFrame(update);
  }

  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule, { passive: true });
  update();
}
