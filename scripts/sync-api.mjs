// Regenerate offline API references from the sibling SDK release tags.
// The site build reads only the checked-in JSON. Run this script from the site root.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
// The SDK snapshots use the in-process compiler API from TypeScript 6.
import ts from "typescript-compiler";

const out = "src/data/api";
mkdirSync(out, { recursive: true });

function git(repo, ...args) {
  return execFileSync("git", ["-C", "../cliff-" + repo, ...args], { encoding: "utf8" });
}

function files(repo, tag, pattern) {
  return git(repo, "ls-tree", "-r", "--name-only", tag, "--", "src", "packages")
    .trim().split("\n").filter(file => pattern.test(file))
    .map(file => [file, git(repo, "show", tag + ":" + file)]);
}

function save(sdk, version, groups) {
  const count = Object.values(groups).reduce((n, entries) => n + Object.keys(entries).length, 0);
  if (!count) throw new Error("No signatures found for " + sdk);
  writeFileSync(out + "/" + sdk + "-" + version + ".json", JSON.stringify(groups, null, 2) + "\n");
  console.log(sdk, version, count);
}

// Emit declarations before walking exports so inferred return types are present.
// Overlay tagged sources on the installed checkout without changing its branch.
function javascript(version) {
  const sources = new Map(files("js", "v" + version, /^packages\/[^/]+\/src\/.*\.ts$/)
    .map(([file, text]) => [resolve("../cliff-js", file), text]));
  const options = {
    module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022, declaration: true, emitDeclarationOnly: true,
    removeComments: true, strict: true, skipLibCheck: true, types: [],
    paths: { "@cliff-format/core": [resolve("../cliff-js/packages/core/src/index.ts")] },
  };
  const host = ts.createCompilerHost(options);
  const { readFile, fileExists } = host;
  host.readFile = path => sources.get(resolve(path)) ?? readFile(path);
  host.fileExists = path => sources.has(resolve(path)) || fileExists(path);
  const rootNames = [...sources.keys()];
  const program = ts.createProgram(rootNames, options, host);
  program.emit(undefined, (_file, text, _bom, _error, inputs) => {
    sources.set(resolve(inputs[0].fileName), text);
  });
  const declarations = ts.createProgram(rootNames, options, host);
  const checker = declarations.getTypeChecker();
  const groups = {};
  for (const entry of ["core", "i18n", "i18n/react", "json", "translate", "vite"]) {
    const [name, subpath = "index"] = entry.split("/");
    const file = declarations.getSourceFile(resolve("../cliff-js/packages", name, "src", subpath + ".ts"));
    const symbols = checker.getExportsOfModule(checker.getSymbolAtLocation(file));
    groups[entry] = Object.fromEntries(symbols.map(symbol => {
      const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
      if (!target.declarations) throw new Error("Unresolved export " + symbol.name);
      const text = target.declarations.map(node => {
        if (ts.isVariableDeclaration(node)) node = node.parent.parent;
        return node.getText().replace(/^export (declare )?/, "").replace(/^ +private .*\n/gm, "");
      }).join("\n");
      return [symbol.name, text];
    }).sort(([a], [b]) => a.localeCompare(b, "en")));
  }
  return groups;
}

// Format the SDK's shipped public API manifests by type. Hide compiler-generated record helpers.
function dotnet(version) {
  const groups = {};
  // The shipped manifest lists members but omits class, enum and record keywords.
  const declarations = new Map();
  const headers = git("dotnet", "grep", "-h", "-E", "^public ", "v" + version, "--", "src/*.cs");
  for (const line of headers.split(/\r?\n/)) {
    const match = line.match(/^public (?:(?:sealed|readonly|static|abstract|partial) )*(?:record struct|class|struct|record|enum|interface|delegate [\w<>]+) (\w+)/);
    if (match) declarations.set(match[1], match[0]);
  }
  for (const [path, text] of files("dotnet", "v" + version, /\/PublicAPI\.Shipped\.txt$/)) {
    const pkg = path.split("/")[1];
    const types = {};
    const clean = value => value.replaceAll("System.Collections.Generic.", "").replaceAll(pkg + ".", "")
      .replaceAll("CliffFormat.", "").replace(/!(?!=)/g, "");
    for (const row of text.split(/\r?\n/)) {
      if (!row.includes(" -> ") || /\.(<Clone>\$|Equals|GetHashCode|Deconstruct|operator [!=]=)\(/.test(row)) continue;
      const [head, result] = row.split(" -> ");
      const [prefix] = head.split(pkg + ".", 1);
      const local = head.slice(prefix.length + pkg.length + 1);
      const type = local.slice(0, local.indexOf("."));
      if (!type || !head.includes(pkg + ".")) throw new Error(row);
      const name = clean(local.slice(type.length + 1));
      const props = types[type] ??= {};
      const accessor = name.match(/^(.+)\.(get|set|init)$/);
      if (accessor) {
        const [, key, method] = accessor;
        if (method === "get") props[key] = prefix + clean(result) + " " + key + " { get; }";
        else props[key] = props[key].replace(" }", " " + method + "; }");
      } else {
        const isConstructor = name.startsWith(type + "(");
        props[name] = prefix.replace("~", "") + (isConstructor ? "" : clean(result) + " ") + name;
      }
    }
    groups[pkg] = Object.fromEntries(Object.keys(types).sort().map(name => {
      const header = declarations.get(name);
      if (!header) throw new Error("Missing type declaration for " + pkg + "." + name);
      return [name, [header, ...Object.values(types[name])].join("\n")];
    }));
  }
  return groups;
}

const selected = process.argv.slice(2);
const include = sdk => !selected.length || selected.includes(sdk);
for (const version of ["0.2.1", "0.3.0"]) {
  if (include("javascript")) save("javascript", version, javascript(version));
  if (!include("python")) continue;
  const sources = Object.fromEntries(files("python", "v" + version, /^src\/cliff_format\/\w+\.py$/));
  save("python", version, JSON.parse(execFileSync("python", ["-X", "utf8", "scripts/python-api.py"], {
    input: JSON.stringify(sources), encoding: "utf8",
  })));
}
if (include("dotnet")) {
  for (const version of ["1.2.0", "1.3.0"]) save("dotnet", version, dotnet(version));
}
