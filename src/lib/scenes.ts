import { readFileSync } from "node:fs";
import { parse, resolveEntry, validate } from "@cliff-format/core";

// The film and interactive demo share the validated download.
const sample = readFileSync("public/examples/play.cliff", "utf8").replaceAll("\r\n", "\n");
if (validate(sample).length) throw new Error("Invalid play.cliff");
const document = parse(sample);

export const scenes = document.groups.map(group => {
  const entry = group.entries[0];
  const { context, type } = resolveEntry(document, group, entry);
  return { key: group.path, context, type, source: entry.source, target: entry.target!, status: entry.status };
});

export const gameEntry = scenes.find(entry => entry.key === "console")!;
export const reviewStatus = "reviewed";

// Validate both frames of the MessageFormat edit using the same SDK as the site.
export const greeting = { source: "Hi, {name}", unfinished: "你好，{name" };
const welcome = (target: string) => [
  "CLIFF 1.2", "namespace: demo", "clan: welcome", "source-language: en-US", "target-language: zh-CN",
  "[menu]", "type: label", "<hello>", "format: mf1", 'source: "' + greeting.source + '"',
  'target: "' + target + '"', "status: " + reviewStatus,
].join("\n");
const issues = validate(welcome(greeting.unfinished));
if (issues.length !== 1 || issues[0].category !== "message.syntax" ||
    validate(welcome(greeting.unfinished + "}")).length) {
  throw new Error("The MF1 example must pass after closing the placeholder.");
}

// Columns from cliff-test/benchmark/offline-v1.2/report.md, in native context order.
export const benchmark = [
  ["CLIFF",      47375, 24198, 2464, 20],
  ["PO",         61484, 26738, 2414,  0],
  ["JSON-plain", 61923, 20423, 2023,  0],
  ["YAML-CLIFF", 63276, 23676, 2464, 20],
  ["JSON-CLIFF", 73785, 26764, 2464, 20],
  ["Fluent",     74556, 39659, 2414,  0],
  ["iOS",        75925, 41028, 2414,  0],
  ["Android",    77980, 43479, 2414,  0],
  ["XLIFF 2.1", 105932, 29624, 2464,  0],
  ["CSV",       140469, 28684, 2464,  0],
] as const;
