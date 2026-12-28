// Keep adjacent alternatives readable as individual blocks without JavaScript.
// Combine only sibling fences, so the same group can recur in another step.
export function initCodeGroups(): void {
  for (const first of document.querySelectorAll<HTMLElement>(".code-variant")) {
    if (!first.isConnected) continue;
    const track = first.querySelector<HTMLElement>(".kit-segments")!;
    const radio = track.querySelector("input")!;
    const panes = [first.querySelector<HTMLElement>(".prose-code")!];
    let next = first.nextElementSibling;
    while (next instanceof HTMLElement && next.matches(".code-variant")
      && next.dataset.codeGroup === first.dataset.codeGroup) {
      const label = next.querySelector("label")!;
      const input = label.querySelector("input")!;
      input.checked = false;
      input.name = radio.name;
      track.insertBefore(label, track.querySelector(".track-lens"));
      const pane = next.querySelector<HTMLElement>(".prose-code")!;
      panes.push(pane);
      first.append(pane);
      next.remove();
      next = first.nextElementSibling;
    }
    if (panes.length < 2) continue;
    first.classList.add("code-group");
    track.style.setProperty("--count", String(panes.length));
    const inputs = [...track.querySelectorAll("input")];
    const sync = () => panes.forEach((pane, index) => {
      pane.hidden = !inputs[index].checked;
    });
    panes.forEach((pane, index) => {
      pane.id = "code-" + radio.name + "-" + index;
      inputs[index].setAttribute("aria-controls", pane.id);
    });
    track.addEventListener("change", sync);
    sync();
  }
}
