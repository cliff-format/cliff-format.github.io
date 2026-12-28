// Read the versioned declarations at build time. Keep overloads and field types
// attached to their defining type so an old page never acquires a new member.
// The SDK snapshots use the in-process compiler API from TypeScript 6.
import ts from "typescript-compiler";

const short = text => text.replace(/\s+/g, " ").trim();
function jsShape(name, signature) {
  const lang = ts.createSourceFile("api.d.ts", signature, ts.ScriptTarget.Latest, true);
  const node = lang.statements[0];
  const call = ts.isFunctionDeclaration(node);
  const kind = call ? "fn" : ts.isVariableStatement(node) ? "value" : "type";
  const args = [], fields = [], methods = [];
  const field = n => ({name: n.name.getText(), signature: short(n.getText()).replace(/;$/, "")});
  function parameters(n) {
    return n.parameters.flatMap(p => {
      if (ts.isObjectBindingPattern(p.name)) {
        if (ts.isTypeLiteralNode(p.type)) return p.type.members.map(field);
        return p.name.elements.map(e => ({ name: e.name.getText(), signature: e.getText() }));
      }
      return [field(p)];
    });
  }
  function member(m) {
    if (ts.isConstructorDeclaration(m)) args.push(...parameters(m));
    else if (ts.isMethodSignature(m) || ts.isMethodDeclaration(m) || ts.isCallSignatureDeclaration(m)) {
      methods.push({name:m.name?.getText() ?? "call", signature:short(m.getText()), args:parameters(m)});
    } else if (ts.isPropertySignature(m) && name === "MessageBuilder" &&
        ["commit","typeFromGroup","render","renderToParts"].includes(m.name.getText())) {
      const method = m.name.getText();
      const fn = m.type.trueType;
      const params = fn ? parameters(fn) : [{name:"params", signature:"params?: Params"}];
      methods.push({name:method, signature:short(m.getText()), args:params});
    } else if (m.name) fields.push(field(m));
  }
  if (call) args.push(...parameters(node));
  for (const m of node.members ?? []) member(m);
  if (ts.isTypeAliasDeclaration(node)) {
    // RenderMethod and RenderPartsMethod expose the same parameters on each callable branch.
    let branch = node.type;
    while (ts.isConditionalTypeNode(branch)) branch = branch.trueType;
    if (ts.isFunctionTypeNode(branch)) args.push(...parameters(branch));
    for (const type of node.type.types ?? [node.type]) {
      for (const m of type.members ?? []) member(m);
    }
  }
  const bases = node.heritageClauses?.flatMap(c => c.types.map(t => t.expression.getText())) ?? [];
  const category = kind !== "type" ? kind : ts.isClassDeclaration(node) ? "class"
    : ts.isInterfaceDeclaration(node) ? "interface" : "alias";
  return {kind, category, args, fields, methods, bases};
}

// Split only outer parameters, preserving tuples, generics and quoted defaults.
function splitArgs(text, python) {
  const parts = [];
  let depth = 0, start = 0, quote = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) { if (c === quote && text[i - 1] !== "\\") quote = ""; }
    else if ("'\"".includes(c)) quote = c;
    else if ("([<".includes(c)) depth++;
    else if (")]>".includes(c)) depth--;
    else if (c === "," && depth === 0) { parts.push(text.slice(start, i)); start = i + 1; }
  }
  parts.push(text.slice(start));
  return parts.map(t => t.trim()).filter(t => t && t !== "self" && t !== "*").map(signature => ({
    name:python ? signature.split(":")[0].replace(/^\*+/, "") : signature.split(" = ")[0].split(" ").at(-1),
    signature,
  }));
}
function pyShape(name, signature) {
  const lines = signature.split("\n");
  const kind = signature.startsWith("class ") ? "type" : signature.startsWith(name + "(") ? "fn" : "value";
  const args = [], fields = [], methods = [];
  if (kind !== "value") for (const line of lines) {
    const match = line.trim().match(/^(\w+)\((.*)\)(?: -> .+)?$/);
    if (match) {
      const params = splitArgs(match[2], true);
      if (match[1] === name || match[1] === "__init__") args.push(...params);
      else methods.push({name:match[1], signature:line.trim(), args:params});
    } else if (line.startsWith(" ")) fields.push({name:line.trim().split(":")[0],signature:line.trim()});
  }
  // @dataclass generates __init__ with one argument per declared field.
  const dataClass = kind === "type" && fields.length > 0 && !signature.includes("__init__(");
  const category = kind !== "type" ? kind : dataClass ? "dataclass" :
    /Error$|^UnsupportedSpecVersion$/.test(name) ? "exception" : "class";
  return {kind, category, args, fields, methods, dataClass};
}
function csShape(name, signature) {
  const args = [], fields = [], methods = [];
  const [declaration, ...lines] = signature.split("\n");
  const category = declaration.match(/\b(class|record(?! struct)|struct|enum|interface|delegate)\b/)?.[1];
  if (!category) throw Error("Unknown declaration for " + name);
  for (const line of lines) {
    const match = line.match(/(?:^| )(\w+|operator [<>]=?)\((.*)\)$/);
    if (match) {
      const params = splitArgs(match[2], false);
      if (match[1] === name && !args.length) args.push(...params);
      else if (match[1] !== name || params.length) methods.push({name:match[1],signature:line,args:params});
    } else if (line.includes("this[")) {
      methods.push({name:"this", signature:line, args:splitArgs(line.match(/this\[(.*?)\]/)[1],false)});
    } else {
      const member = line.split(/ \{ | = /)[0].split(" ").at(-1);
      fields.push({name:member,signature:line});
    }
  }
  return {kind:"type",category,args,fields,methods};
}
export function describe(sdk, snapshot) {
  const shape = {javascript:jsShape,python:pyShape,dotnet:csShape}[sdk];
  return Object.entries(snapshot).map(([group, data]) => {
    const symbols = Object.entries(data).map(([name,signature]) => ({
      name, signature, id:group.replace("/", "-")+"-"+name, ...shape(name,signature)
    }));
    for (const item of symbols) {
      for (const base of item.bases ?? []) {
        const parent = symbols.find(s => s.name === base);
        if (parent) {
          item.fields.push(...parent.fields.filter(f => !item.fields.some(other => other.name === f.name)));
          item.methods.push(...parent.methods.filter(f => !item.methods.some(other => other.name === f.name)));
        }
      }
    }
    return {group, symbols};
  });
}
