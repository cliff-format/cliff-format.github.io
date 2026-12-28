import { AsyncLocalStorage } from "node:async_hooks";

// Keep sibling slots independent when Astro renders them concurrently.
export const insideGlass = new AsyncLocalStorage<boolean>();
export const insideWell = new AsyncLocalStorage<boolean>();

export function requireStandalone(component: string): void {
  if (insideGlass.getStore()) {
    throw new Error(`${component} 禁止卡片嵌套。请将此控件移到透镜玻璃容器外。参见 docs/style.md。`);
  }
}
