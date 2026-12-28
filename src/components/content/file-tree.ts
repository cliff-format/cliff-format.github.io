export interface TreeNode {
  name: string;
  note?: string;
  children?: TreeNode[];
}

// Folders end in a slash. Only folders can own the next level of indentation.
export function parseTree(source: string): TreeNode[] {
  const root: TreeNode[] = [];
  const levels = [root];
  for (const line of source.replaceAll("\t", "  ").split(/\r?\n/)) {
    if (!line.trim()) continue;
    const depth = line.search(/\S/) / 2;
    if (!Number.isInteger(depth) || !levels[depth]) {
      throw new Error("Indent filetree entries by two spaces under a folder ending in /: " + line);
    }
    levels.length = depth + 1;
    const [name, note] = line.trim().split(/\s+#\s+(.+)/);
    const item: TreeNode = { name, note };
    levels[depth].push(item);
    if (item.name.endsWith("/")) {
      item.children = [];
      levels.push(item.children);
    }
  }
  return root;
}
