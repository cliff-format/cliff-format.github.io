import type { APIRoute } from "astro";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export async function getStaticPaths() {
  const directory = join(process.cwd(), "public", "cursors");
  return (await readdir(directory))
    .filter(file => file.endsWith(".svg"))
    .map(file => ({ params: { name: file.slice(0, -4) }, props: { path: join(directory, file) } }));
}

// Only light cursors need a hard alpha edge. Dark pages use the original SVGs.
const edge = `<filter id="edge" filterUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"
    color-interpolation-filters="sRGB">
    <feComponentTransfer><feFuncA type="discrete" tableValues="0 1"/></feComponentTransfer>
  </filter>`;

export const GET: APIRoute = async ({ props }) => {
  const source = await readFile(props.path, "utf8");
  const svg = source.replace(/<svg\b[^>]*>/, `$&\n  ${edge}\n  <g filter="url(#edge)">`)
    .replace("</svg>", "  </g>\n</svg>");
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
};
