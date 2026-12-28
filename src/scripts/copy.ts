/** Clipboard feedback for command and article-link copy buttons. */
export function initCopy(): void {
  const check = document.querySelector<HTMLTemplateElement>("#copy-success")!;
  const timers = new WeakMap<HTMLButtonElement, number>();
  document.addEventListener("click", async event => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>("button[data-copy], button[data-copy-link]");
    if (!button || button.disabled) return;
    try {
      await navigator.clipboard.writeText(button.dataset.copy ?? location.href);
    } catch {
      // Clipboard access can be denied. The source text stays selectable.
      return;
    }
    const icon = button.querySelector(".copy-idle");
    if (icon && !button.querySelector(".copy-done")) icon.after(check.content.cloneNode(true));
    button.dataset.copied = "true";
    clearTimeout(timers.get(button));
    timers.set(button, window.setTimeout(() => {
      delete button.dataset.copied;
      timers.delete(button);
    }, 1600));
  });
}
