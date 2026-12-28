export function initCodeCopy(root: ParentNode = document): void {
  for (const pane of root.querySelectorAll(".prose-code")) {
    const button = pane.querySelector<HTMLButtonElement>(".code-copy")!;
    const caption = button.querySelector(".code-copy-caption")!;
    const label = caption.textContent;
    button.addEventListener("click", async () => {
      const text = pane.querySelector("pre code")?.textContent ?? "";
      try {
        await navigator.clipboard.writeText(text);
        button.dataset.copied = "true";
        caption.textContent = button.dataset.done!;
        window.setTimeout(() => {
          delete button.dataset.copied;
          caption.textContent = label;
        }, 1600);
      } catch {
        // Clipboard access can be denied; selecting the code still works.
      }
    });
  }
}
