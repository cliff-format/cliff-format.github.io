// Consecutive numbers refer to a contiguous run in the shared layout.
export function expand(parts, dictionary) {
  return parts.map(part => Array.isArray(part) ? dictionary.slice(...part).join("")
    : typeof part === "number" ? dictionary[part] : part).join("");
}

// Read the static dictionary as data. Site checks never execute generated JS.
export async function unpackPage(html, loadDictionary) {
  const match = html.match(/<script type="application\/json" data-shared-layout>([^]*?)<\/script><script src="(\/_astro\/shared-[a-f0-9]+\.js)"><\/script>/);
  if (!match) {
    if (html.includes("data-shared-layout")) throw Error("Malformed layout recipe");
    return html;
  }
  const dictionary = await loadDictionary(match[2]);
  const markup = expand(JSON.parse(match[1]), dictionary);
  const article = html.slice(html.indexOf("<article"), html.indexOf("</article>") + 10);
  const body = markup.replace("<template data-article></template>", () => article);
  return html.slice(0, html.indexOf("<main id=")) + body + html.slice(match.index + match[0].length);
}

export function parseDictionary(source) {
  const start = source.indexOf("/*layout*/");
  const end = source.lastIndexOf("/*end*/");
  if (start < 0 || end <= start) throw Error("Missing layout dictionary");
  return JSON.parse(source.slice(start + "/*layout*/".length, end));
}
