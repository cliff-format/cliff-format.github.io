
function alignMenuRecess(track: HTMLElement, active: HTMLElement | null): void {
  if (active) {
    const option = active.getBoundingClientRect();
    const top = option.top - track.getBoundingClientRect().top + track.scrollTop - track.clientTop;
    if (track.style.getPropertyValue("--menu-recess-y") !== top + "px") {
      track.style.setProperty("--menu-recess-y", top + "px");
    }
    if (track.style.getPropertyValue("--menu-recess-height") !== option.height + "px") {
      track.style.setProperty("--menu-recess-height", option.height + "px");
    }
  }
  track.toggleAttribute("data-menu-recess", true);
  track.toggleAttribute("data-recess-visible", !!active);
}

/** Keep the recess on the hovered row, then return it to the keyboard selection. */
export function mountMenuRecess(panel: HTMLElement, list: HTMLElement): void {
  let hovered: HTMLElement | null = null;
  const align = () => {
    if (!panel.matches(":popover-open, dialog[open], [role=group]:not([popover], [inert])")) {
      hovered = null;
      list.removeAttribute("data-recess-visible");
      return;
    }
    if (hovered?.hidden) hovered = null;
    const current = list.querySelector<HTMLElement>(":is(button,a[href]):not([hidden]):focus-visible")
      ?? list.querySelector<HTMLElement>(":is(button,a[href]):not([hidden])[data-active]")
      ?? list.querySelector<HTMLElement>("button:not([hidden])[aria-selected=true], a[aria-current=true]");
    alignMenuRecess(list, hovered ?? current);
  };
  const resize = new ResizeObserver(align);
  resize.observe(list);
  for (const row of list.querySelectorAll<HTMLElement>("button,a[href]")) {
    resize.observe(row);
    row.addEventListener("pointerenter", event => {
      if (event.pointerType !== "touch") { hovered = row; align(); }
    });
  }
  list.addEventListener("pointerleave", () => { hovered = null; align(); });
  list.addEventListener("focusin", () => { hovered = null; align(); });
  panel.addEventListener("toggle", align);
  new MutationObserver(records => {
    if (records.some(record => record.attributeName === "data-active")) hovered = null;
    align();
  }).observe(list, { subtree:true, attributeFilter:["data-active","aria-selected","hidden"] });
}

/** Apply the same sliding recess to the browser's native select picker. */
export function initSelectMenus(): void {
  if (!CSS.supports("appearance", "base-select")) return;
  for (const track of document.querySelectorAll<HTMLElement>(".select-picker-options")) {
    const select = track.closest("select");
    if (!select) continue;
    let hovered: HTMLOptionElement | null = null;
    const align = () => {
      if (!select.matches(":open")) {
        hovered = null;
        track.removeAttribute("data-recess-visible");
        return;
      }
      alignMenuRecess(track, hovered ?? select.querySelector("option:focus") ?? select.selectedOptions[0] ?? null);
    };
    const resize = new ResizeObserver(align);
    resize.observe(track);
    for (const option of select.options) {
      resize.observe(option);
      option.addEventListener("pointerenter", event => {
        if (event.pointerType === "touch" || option.matches(":disabled")) return;
        hovered = option;
        align();
      });
    }
    // Crossing into the next option shouldn't slide back to the selection.
    track.addEventListener("pointerleave", () => {
      hovered = null;
      align();
    });
    select.addEventListener("focusin", event => {
      if (event.target instanceof HTMLOptionElement && event.target.matches(":focus-visible")) hovered = null;
      align();
    });
  }
}

function rememberLocale(lang: string) {
  try { localStorage.setItem("cliff-locale", lang); }
  catch { try { sessionStorage.setItem("cliff-locale", lang); } catch {} }
  try { sessionStorage.removeItem("cliff-locale-dismissed"); } catch {}
}

function suggestLanguage(links: HTMLAnchorElement[]) {
  const root = document.documentElement;
  const dialog = document.querySelector<HTMLDialogElement>("#language-suggestion");
  const target = links.find(link => link.lang === root.dataset.suggestLocale);
  if (!dialog || !target || !dialog.showModal) return;
  const message = dialog.querySelector<HTMLElement>("[data-languages]")!;
  const copy = JSON.parse(message.dataset.languages!)[target.lang];
  dialog.lang = target.lang;
  dialog.dir = target.lang === "ar" ? "rtl" : "ltr";
  dialog.querySelector("h3")!.textContent = copy.title;
  message.querySelector("span")!.textContent = copy.message;
  dialog.querySelector('[value="confirm"] .btn__label')!.textContent = copy.accept;
  dialog.querySelector('[value="cancel"] .btn__label')!.textContent = copy.keep;
  const close = dialog.querySelector<HTMLButtonElement>("[data-lang-close]")!;
  close.setAttribute("aria-label", copy.close);

  const stay = (remember: boolean) => {
    if (remember) rememberLocale(root.lang);
    else {
      try { sessionStorage.setItem("cliff-locale-dismissed", "1"); } catch {}
    }
    delete root.dataset.suggestLocale;
    if (dialog.open) dialog.close("stay");
    document.dispatchEvent(new Event("cliff:language-resolved"));
  };
  close.addEventListener("click", () => stay(false));
  dialog.addEventListener("submit", event => {
    if (event.submitter?.getAttribute("value") === "confirm") return;
    // Start the film within the same user gesture as the language choice.
    event.preventDefault();
    stay(true);
  });
  dialog.addEventListener("close", () => {
    if (dialog.returnValue === "confirm") {
      rememberLocale(target.lang);
      location.assign(target.href);
    } else if (dialog.returnValue !== "stay") stay(false);
  });
  dialog.showModal();
}

/** Expand the trigger glass to the left when its container has room. */
export function initLanguageMenu(): void {
  const languages = [...document.querySelectorAll<HTMLAnchorElement>("#lang-menu a[lang], #mobile-lang-menu a[lang]")];
  const updateLinks = () => {
    for (const link of languages) {
      link.search = location.search;
      link.hash = location.hash;
    }
  };
  updateLinks();
  window.addEventListener("hashchange", updateLinks);
  document.querySelector("[data-film]")?.addEventListener("cliff:film-open", updateLinks);
  for (const link of languages) link.addEventListener("click", () => rememberLocale(link.lang));
  suggestLanguage(languages);
  for (const trigger of document.querySelectorAll<HTMLButtonElement>(".ui-dropdown")) {
    const menu = document.getElementById(trigger.getAttribute("popovertarget") ?? "");
    const dropdown = trigger.closest<HTMLElement>(".dropdown");
    if (!menu || !dropdown) continue;
    const row = dropdown.closest<HTMLElement>(".docs-head-row, .head-row");
    const container = row ?? dropdown.parentElement;
    const nav = row?.querySelector<HTMLElement>(".head-nav");
    const search = row?.querySelector<HTMLElement>(".search-glass");
    const list = menu.querySelector(".lang-list");
    const links = [...menu.querySelectorAll("a")];
    const current = links.find(link => link.hasAttribute("aria-current"));
    let hovered: HTMLAnchorElement | null = null;
    let focused: HTMLAnchorElement | null = null;
    const alignRecess = () => {
      if (!(list instanceof HTMLElement) || !menu.matches(":popover-open")) return;
      alignMenuRecess(list, hovered ?? focused ?? current ?? null);
    };
    for (const link of links) {
      link.addEventListener("pointerenter", event => {
        if (event.pointerType === "touch") return;
        hovered = link;
        alignRecess();
      });
      link.addEventListener("focus", () => {
        if (!link.matches(":focus-visible")) return;
        hovered = null;
        focused = link;
        alignRecess();
      });
      link.addEventListener("blur", () => {
        if (focused !== link) return;
        focused = null;
        alignRecess();
      });
    }
    list?.addEventListener("pointerleave", () => {
      hovered = null;
      alignRecess();
    });
    const place = () => {
      const button = trigger.getBoundingClientRect();
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const viewport = document.documentElement.clientWidth;
      const width = Math.min(13 * rem, viewport - 24);
      const left = Math.max(12, button.right - width);
      const bounds = container?.getBoundingClientRect();
      const navigation = nav?.getBoundingClientRect();
      const field = search?.getBoundingClientRect();
      // The shared pane grows from the button's right edge. Only a separate
      // popover can shift right to clear the viewport or a narrow container.
      const detached = button.right - width < Math.max(12, bounds?.left ?? 0) ||
        (row && viewport <= 900) || (navigation && navigation.right + 12 > left) ||
        (field && field.left + 14 * rem > left);
      // Mirror the fixed left edge across the grid centre. Reading the animated
      // width here would feed each resize back into the next layout.
      if (bounds && field && search) {
        const trim = detached ? 0 : Math.max(0, bounds.left + bounds.right - field.left - left + 12);
        search.style.setProperty("--menu-space", trim + "px");
      }
      dropdown.toggleAttribute("data-detached", !!detached);
      dropdown.style.setProperty("--trigger-width", button.width + "px");
      dropdown.style.setProperty("--trigger-height", button.height + "px");
      dropdown.style.setProperty("--menu-width", width + "px");
      const bottom = Math.max(button.bottom, navigation?.bottom ?? 0);
      menu.style.top = (detached ? bottom + 10 : button.bottom) + "px";
      menu.style.left = left + "px";
      menu.style.right = "auto";
    };
    let keyboard = false;
    let hoverTimer = 0;
    let openedByHover = false;
    const cancelHover = () => window.clearTimeout(hoverTimer);
    const canHover = matchMedia("(any-hover: hover)");
    dropdown.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch" || !canHover.matches) return;
      cancelHover();
      if (menu.matches(":popover-open")) return;
      hoverTimer = window.setTimeout(() => {
        keyboard = false;
        openedByHover = true;
        menu.showPopover({ source: trigger });
      }, 90);
    });
    dropdown.addEventListener("pointerleave", () => {
      cancelHover();
      if (!openedByHover) return;
      hoverTimer = window.setTimeout(() => {
        if (openedByHover && !menu.matches(":focus-within")) menu.hidePopover();
      }, 180);
    });
    trigger.addEventListener("click", (event) => {
      cancelHover();
      keyboard = !event.detail;
      // A click after the hover delay keeps the menu open for selection.
      if (openedByHover && menu.matches(":popover-open")) {
        event.preventDefault();
        openedByHover = false;
        if (keyboard) current?.focus();
      }
    });
    menu.addEventListener("beforetoggle", (event) => {
      if (event.newState === "open") place();
      else {
        cancelHover();
        search?.style.removeProperty("--menu-space");
        openedByHover = false;
        hovered = null;
        focused = null;
        list?.removeAttribute("data-recess-visible");
      }
      trigger.setAttribute("aria-expanded", String(event.newState === "open"));
    });
    menu.addEventListener("toggle", () => {
      if (!menu.matches(":popover-open")) return;
      if (keyboard) current?.focus();
      alignRecess();
    });
    menu.addEventListener("keydown", (event) => {
      if (event.key === "Escape") trigger.focus();
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      const i = links.indexOf(document.activeElement as HTMLAnchorElement);
      links[(i + links.length + (event.key === "ArrowDown" ? 1 : -1)) % links.length]?.focus();
    });
    const align = () => {
      if (menu.matches(":popover-open")) place();
    };
    const resize = new ResizeObserver(align);
    resize.observe(trigger);
    if (container) resize.observe(container);
    const optionResize = new ResizeObserver(alignRecess);
    if (list) optionResize.observe(list);
    links.forEach(link => optionResize.observe(link));
    addEventListener("resize", align, { passive: true });
    addEventListener("scroll", align, { passive: true });
  }
}
