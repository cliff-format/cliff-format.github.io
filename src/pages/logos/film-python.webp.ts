import type { APIRoute } from "astro";
import { readFile } from "node:fs/promises";
import sharp from "sharp";

// Rasterize the gradient once at build time. Decoding the SVG in the
// browser still leaves a costly first paint during the SDK reveal.
export const GET: APIRoute = async () => {
  const logo = await readFile("public/logos/python.svg", "utf8");
  // The source uses points without a viewBox. Preserve its 96 dpi bounds.
  const svg = logo.replace("<svg", '<svg viewBox="0 0 111.161356 134.668107"');
  const data = await sharp(Buffer.from(svg), { density: 320 })
    .resize({ height: 384 })
    .webp({ lossless: true })
    .toBuffer();
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/webp" } });
};
