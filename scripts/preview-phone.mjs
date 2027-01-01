// Serve a local copy of the built homepage. The deployed site never loads the probe.
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { parseArgs } from "node:util";
import sharp from "sharp";
import sirv from "sirv";
import { renderSVG, renderUnicodeCompact } from "uqr";
import { measurePlayback } from "./phone-film.mjs";

const { values } = parseArgs({ options: { host: { type: "string" }, port: { type: "string" } } });
const addresses = Object.values(networkInterfaces()).flat()
  .filter(entry => entry.family === "IPv4" && !entry.internal)
  .map(entry => entry.address)
  .filter(ip => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip));
const host = values.host ?? addresses[0];
if (host !== "127.0.0.1" && !addresses.includes(host)) {
  throw Error("Choose a local network address with --host. Available addresses: " + addresses.join(", "));
}
const port = Number(values.port ?? process.env.PORT ?? 4176);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Choose a port from 1 to 65535.");
const origin = `http://${host}:${port}`;
const token = randomBytes(16).toString("hex");
const endpoint = "/report/" + token;
const path = "/?probe=" + token;
const url = origin + path + "#intro";
const home = await readFile("dist/index.html", "utf8").catch(error => {
  if (error.code === "ENOENT") throw Error("Run pnpm build:astro before starting the phone preview.");
  throw error;
});
const script = `<script>(${measurePlayback})(${JSON.stringify(endpoint)})</script>`;
if (!home.includes("</body>")) throw Error("Cannot attach the playback probe to dist/index.html.");
const html = home.replace("</body>", () => script + "</body>");
const assets = sirv("dist", { dev: true, etag: true, extensions: [] });
await mkdir("shots", { recursive: true });

// The fade is part of the landing. Report it separately to isolate the busiest frames.
const intervals = [
  ["opening", 0, 8000],
  ["editor", 8000, 32000],
  ["translation-kit", 32000, 52000],
  ["landing", 52000, Infinity],
  ["fade", 56910, 59360],
];

function summarize(frames, start, end) {
  const gaps = frames.filter(([time, , gap]) => time >= start && time < end && gap > 0)
    .map(([, , gap]) => gap).sort((a, b) => a - b);
  if (!gaps.length) return;
  return {
    samples: gaps.length,
    meanMs: Math.round(gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length * 10) / 10,
    p95Ms: gaps[Math.ceil(gaps.length * .95) - 1],
    maxMs: gaps.at(-1), over50Ms: gaps.filter(gap => gap > 50).length,
  };
}

let remaining = 100;
async function receive(req, res) {
  const reject = status => res.writeHead(status).end();
  if (req.headers.origin !== origin || req.headers["content-type"] !== "application/json") return reject(403);
  if (!remaining) return reject(429);
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > 600_000) return reject(413);
    chunks.push(chunk);
  }
  const report = JSON.parse(Buffer.concat(chunks).toString());
  const frames = report?.frames;
  if (!Array.isArray(frames) || !frames.length ||
    !frames.every(f => Array.isArray(f) && f.length === 3 && f.every(Number.isFinite))) return reject(400);
  remaining--;
  report.summary = {};
  for (const [name, start, end] of intervals) {
    const stats = summarize(frames, start, end);
    if (stats) report.summary[name] = stats;
  }
  const file = `shots/phone-film-${Date.now()}.json`;
  await writeFile(file, JSON.stringify(report), { flag: "wx" });
  console.log(file, frames.length, "samples");
  console.table(report.summary);
  res.writeHead(204).end();
}

const server = createServer((req, res) => {
  if (req.headers.host !== host + ":" + port) return res.writeHead(403).end();
  if (req.method === "POST" && req.url === endpoint) {
    return receive(req, res).catch(error => {
      console.error(error.message);
      res.writeHead(error instanceof SyntaxError ? 400 : 500).end();
    });
  }
  if (req.method === "GET" && req.url === path) {
    console.log("Phone preview opened");
    return res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
    }).end(html);
  }
  const asset = /^\/(?:_astro|audio|cursors|examples|fonts|icons|logos|optics|scenes|textures)\/[\w./-]+(?:\?.*)?$/;
  if (["GET", "HEAD"].includes(req.method) && !req.url.includes("..") &&
    (req.url === "/favicon.svg" || asset.test(req.url))) {
    return assets(req, res);
  }
  res.writeHead(404).end();
});

const qr = { border: 4, ecc: "M" };
await sharp(Buffer.from(renderSVG(url, qr))).resize(600, 600, { kernel: "nearest" })
  .png().toFile("shots/phone-preview.png");
server.listen(port, host, () => {
  if (addresses.length > 1) console.log("Use --host to select another address:", addresses.join(", "));
  if (process.stdout.isTTY) console.log("\x1b[97;40m" + renderUnicodeCompact(url, qr) + "\x1b[0m");
  console.log("Scan shots/phone-preview.png or open", url);
  console.log("Finish or skip the film to save a report. Press Ctrl+C to stop.");
});
