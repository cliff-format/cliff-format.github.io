// Every behavior is an enhancement. Import each small module here so the
// browser loads one deferred bundle and each feature can be tested in isolation.
import { initTheme } from "./theme";
import { initLanguageMenu, initSelectMenus } from "./language-menu";
import { initCopy } from "./copy";
import { initSearch } from "./search";
import { initReading } from "./reading";
import { initCodeCopy } from "./code-copy";
import { initCodeGroups } from "./code-groups";
import { initControls } from "./controls";
import { initScrollEdges } from "./scroll-edges";

initTheme();
initLanguageMenu();
initSelectMenus();
initCopy();
initSearch();
initReading();
initCodeGroups();
initControls();
initCodeCopy();
initScrollEdges();

if (import.meta.hot) {
  const style = document.querySelector("style[data-app-styles]");
  let latest = 0;
  import.meta.hot.on("cliff:styles", async (timestamp: number) => {
    if (!style) return;
    latest = timestamp;
    const css = await fetch("/src/styles/app.css?direct&t=" + timestamp);
    if (!css.ok) return;
    const text = await css.text();
    if (timestamp === latest) style.textContent = text;
  });
}
