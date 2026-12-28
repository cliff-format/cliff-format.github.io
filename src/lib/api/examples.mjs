// Each snippet is independent. Prepare only the adapter needed by the active group.
export function setup(sdk, group, version) {
  const text = "CLIFF " + version + `
namespace: demo
clan: settings
source-language: en-US
target-language: zh-CN

[video]
type: label

<resolution>
source: "Resolution"
target: "分辨率"
status: translated`;
  if (sdk === "python") return `import cliff_format as cf
from cliff_format import converter as cv

path = "zh-CN/settings.cliff"
text = """${text}"""
doc = cf.parse(text, path=path)
group, entry = doc.entries()[0]
fix = cf.Correction(line=12, category="tag-quote",
                    message="Remove quotes",
                    before='"translated"', after="translated")`;

  if (sdk === "javascript") {
    if (group === "i18n/lite") return `import { parse } from "@cliff-format/core";
import { createI18n } from "@cliff-format/i18n/lite";

const doc = parse(\`${text}\`);`;
    const lib = group === "core" ? "": "\nimport * as " +
      ({i18n:"I", "i18n/react":"R", json:"J", vite:"V", translate:"X"})[group]+
      ' from "@cliff-format/'+group+'";';
    const base = `import * as C from "@cliff-format/core";${lib}${group==="i18n/react"?'\nimport * as I from "@cliff-format/i18n";':""}

const path = "zh-CN/settings.cliff";
const text = ${String.fromCharCode(96)}${text}${String.fromCharCode(96)};
const doc = C.parse(text, { path });
const group = doc.groups[0]!;
const entry = group.entries[0]!;
const identity = {
  namespace: "demo", clan: "settings",
  sourceLanguage: "en-US", targetLanguage: "zh-CN"
};
const key = "demo.settings.video.resolution";`;
    if (group === "i18n" || group === "i18n/react") return base+`
const scope = { namespace: "demo", clan: "settings", group: "video" };
const app = I.createI18n({ locale: "zh-CN", resources: [doc] });
const { t } = app.scope(scope);`+(group === "i18n/react" ? '\nfunction App() { return <span>{R.useTranslation(scope).t.render("resolution")}</span>; }' : `
const fresh = () => I.createI18n({ locale: "zh-CN" });
const icu = I.createFullIcu();
const values = { name: "Lin" };
const catalog = new I.Catalog();
catalog.addDocument(doc);
const runtime = app as I.I18n & I.I18nRuntime;`);
    if(group==="vite")return base+'\nconst scan = V.resolveCliffOptions({ dirs: ["src/locales"] });';
    if(group==="translate")return base+String.raw`
const pending = text.replace('target: "分辨率"\nstatus: translated', 'status: initial');
const mock: X.DeepSeekOptions = {
  requireApiKey: false,
  fetch: async () => Response.json({
    choices: [{ message: { content: text }, finish_reason: "stop" }],
    usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 }
  })
};
const client = X.createDeepSeekClient(mock);`;
    return base;
  }

  const module = group.replace("CliffFormat.","");
  if (module==="MSBuild")return `<ItemGroup>
  <PackageReference Include="CliffFormat.MSBuild" Version="${version==="1.2"?"1.3.0":"1.2.0"}" PrivateAssets="all" />
  <CliffResource Include="Localization/**/*.cliff" />
</ItemGroup>`;
  if (module==="I18n.Generators")return `<ItemGroup>
  <PackageReference Include="CliffFormat.I18n" Version="${version==="1.2"?"1.3.0":"1.2.0"}" />
  <PackageReference Include="CliffFormat.I18n.Generators" Version="${version==="1.2"?"1.3.0":"1.2.0"}" PrivateAssets="all" />
  <CliffTranslation Include="Localization/**/*.cliff" />
</ItemGroup>`;
  const imports=`using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Globalization;
using CliffFormat;`+(group==="CliffFormat"?"":"\nusing "+group+";");
  if(module==="Authoring")return imports;
  const base=imports+`

const string path = "zh-CN/settings.cliff";
const string key = "demo.settings.video.resolution";
const string text = """
${text}
""";
var doc = Cliff.Parse(text);
var group = doc.Groups[0];
var entry = group.Entries[0];`;
  if(module==="Converters")return base+`
IResourceConverter converter = new PoResourceConverter();
var readOptions = new ResourceReadOptions {
    Namespace = "demo", Clan = "settings", TargetLanguage = "zh-CN"
};
var resx = ResxExporter.Export(doc);
string neutral = resx.Files.First(f => f.IsNeutral).Content;
string localized = resx.Files.First(f => !f.IsNeutral).Content;`;
  if(module==="I18n")return base+`
var app = new CliffI18n(new CliffI18nOptions { Locale = "zh-CN" });
app.Add(doc);
var scope = app.Scope("demo", "settings", "video");
var msg = scope["resolution"];
var values = new Dictionary<string, object?> { ["name"] = "Lin" };
var builder = new CliffCatalogBuilder("demo", "settings", "en-US", "zh-CN");
builder.Group("video").Type("label").Entry("resolution").Source("Resolution").Status("initial");
var multi = new CliffCatalogSetBuilder("demo", "settings").TargetLanguage("zh-CN");
multi.Entry("video", "resolution", e => e.Source("Resolution").Type("label"));
IcuFunctionFormatter fmt = (v, opts, c) => Convert.ToString(v, c) ?? "";
IcuFunctionSelector choose = (v, c) => new[] { v?.ToString() ?? "other" };
var registry = IcuFunctionRegistry.CreateDefault();`;
  if(module==="Generators")return base+'\nvar set = CliffTranslationSet.Create(new[] { doc });';
  return base+`
var otherLocale = Cliff.Parse(text.Replace("zh-CN", "de-DE")
    .Replace("分辨率", "Auflösung"));
var terms = Cliff.Parse(text.Replace("[video]", "variant: glossary\\n[video]")
    .Replace("type: label", "type: noun"));
var incomingTerms = Cliff.Parse(Cliff.Serialize(terms));`;
}
