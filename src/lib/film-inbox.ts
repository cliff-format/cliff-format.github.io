import { canonicalId, checkRenderedWidth, parse, resolveEntry, validate } from "@cliff-format/core";
import { createI18n } from "@cliff-format/i18n";

// Keep the MF2 source, its selectable branches and the rendered UI together.
const branches = [
  ".input {$n :number}",
  ".match $n",
  "0 {{收件箱为空}}",
  "* {{{$n} 封新邮件}}",
];
const states = ["initial", "translated", "reviewed", "final"] as const;
const header = `CLIFF 1.2
namespace: demo
clan: inbox
source-language: en-US
target-language: zh-CN

[mail]
context: "Inbox"

<total>
type: label
format: mf2
source: ".input {$n :number}\\n.match $n\\n0 {{No mail}}\\none {{One email}}\\n* {{{$n} emails}}"
target: ${JSON.stringify(branches.join("\n"))}
status: reviewed

[mail.toolbar]
context: "Toolbar"
type: verb
max-width: 4

<send>
source: "Send"
target: "发送"
status: final

<reply>
source: "Reply"`;

const short = "回复";
const long = "回复邮件";
const documents = states.map(status => {
  const target = status === "initial" ? "" : `\ntarget: "${short}"`;
  const file = header + target + "\nstatus: " + status;
  if (validate(file).length) throw new Error("Invalid inbox example at " + status);
  return file;
});
const finalFile = documents.at(-1)!;
const doc = parse(finalFile);
const group = doc.groups.find(group => group.path === "mail.toolbar")!;
const commands = group.entries.map(entry => ({
  id: entry.id, source: entry.source, target: entry.target!,
  ...resolveEntry(doc, group, entry),
}));
const reply = commands.find(item => item.id === "reply")!;
const id = canonicalId(doc.header.namespace, doc.header.clan, group.path, reply.id);
const cells = [long, short].map(text => {
  const { status, cells } = checkRenderedWidth(reply.maxWidth, [text], { covered: true });
  return { text, status, cells: cells! };
});
const catalog = createI18n({ locale: "zh-CN", resources: [finalFile] });
const total = catalog.scope({ namespace: "demo", clan: "inbox", group: "mail" }).t("total");
const outputs = [0, 3, 12].map(n => ({ n, text: total.render({ n }) }));
if (outputs[0].text !== "收件箱为空" || outputs[2].text !== "12 封新邮件" ||
    cells[0].status !== "fail" || cells[1].status !== "pass" ||
    commands.some(item => item.context !== "Inbox Toolbar" || item.type !== "verb" || item.maxWidth !== 4)) {
  throw new Error("The inbox film must match the SDK results.");
}
export const inbox = { branches, outputs, group: group.path, commands, reply, id, cells, states, pendingFile: documents[0], finalFile };
