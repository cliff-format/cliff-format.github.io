// Use the same CLIFF grammar and token colors in Markdown and live examples.
/** @satisfies {NonNullable<import("astro").AstroUserConfig["markdown"]>["shikiConfig"]} */
export const shikiConfig = {
  themes: {
    light: "github-light",
    dark: "github-dark",
  },
  wrap: false,
  // Reuse the editor's syntax roles in both GitHub themes. Keep the
  // original tokenization so copying a sample preserves its text.
  transformers: [{
    name: "cliff-syntax-colors",
    preprocess(_, options) {
      options.colorReplacements = {
        "#005cc5": "var(--code-key)", "#79b8ff": "var(--code-key)",
        "#032f62": "var(--code-str)", "#9ecbff": "var(--code-str)",
        "#d73a49": "var(--code-dir)", "#f97583": "var(--code-dir)",
        "#6f42c1": "var(--code-id)", "#b392f0": "var(--code-id)",
        "#22863a": "var(--code-final)", "#85e89d": "var(--code-final)",
        "#e36209": "var(--secondary-text)", "#ffab70": "var(--secondary-text)",
        "#6a737d": "var(--muted)",
      };
    },
    pre(node) {
      const meta = this.options.meta?.__raw ?? "";
      for (const match of meta.matchAll(/(?:^|\s)(title|group|tab)=(?:"([^"]*)"|'([^']*)'|(\S+))/g)) {
        node.properties["data-code-" + match[1]] = match[2] ?? match[3] ?? match[4];
      }
      if (this.options.lang === "filetree") node.properties["data-file-tree"] = this.source;
    },
  }],
  langs: [{
    name: "cliff",
    scopeName: "source.cliff",
    repository: {},
    patterns: [
      { match: "^\\s*#.*$", name: "comment.line.cliff" },
      { match: "^CLIFF\\s+[0-9.]+", name: "keyword.control.cliff" },
      { match: "^\\s*(\\[[^\\]]+\\]|<[^>]+>)", name: "entity.name.function.cliff" },
      {
        match: "^\\s*(status):\\s*(translated|reviewed|final)\\b",
        captures: {
          1: { name: "support.type.property-name.cliff" },
          2: { name: "entity.name.tag.cliff" },
        },
      },
      { match: "^\\s*[\\w-]+(?=\\s*[:=])", name: "support.type.property-name.cliff" },
      { match: "::", name: "keyword.operator.cliff" },
      { begin: '"', end: '"', name: "string.quoted.double.cliff",
        patterns: [{ match: "\\\\.", name: "constant.character.escape.cliff" }] },
    ],
  }, {
    name: "filetree",
    scopeName: "text.filetree",
    repository: {},
    patterns: [],
  }],
};
