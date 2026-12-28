import { core, extras, sets, effective } from "./core.mjs";
import { python, conversions } from "./python.mjs";
import { functions, models, actions, setters } from "./runtime.mjs";
import { tools } from "./tools.mjs";
import { dotnet, runtime, authoring, setters as csSetters } from "./dotnet.mjs";

export const rows = data => data.trim().split(/\r?\n/).filter(Boolean).map(row => row.split("|"));
function table(...data) {
  const book = new Map();
  for (const sheet of data) for (const [key, ...row] of rows(sheet)) {
    if (book.has(key) || ![3,5].includes(row.length)) throw Error("Check API article " + key);
    book.set(key, row);
  }
  return book;
}

function coreHelpers(book, sdk) {
  for (const [name, zh, en, rz, re] of rows(effective)) {
    const key = sdk === "dotnet" ? "GetEffective" + name + (name === "Emotion" ? "s" : "") :
      sdk === "python" ? "effective_" + name.replace("MaxWidth","max_width").toLowerCase() : "effective" + name;
    const sample = sdk === "dotnet" ? "var result = group." + key + "(entry);" :
      sdk === "python" ? "print(cf." + key + "(entry, group))" : "C." + key + "(entry, group)";
    book.set(key, ["只根据当前组和条目计算" + zh + "。不遍历祖先组。",
      "Compute " + en + " from this entry and its immediate section only. Ancestors are not traversed.",sample,rz+"。",re+"."]);
  }
  for (const [name,zh,en,tag] of rows(sets)) {
    book.set(name,["检查"+zh+"是否属于 SDK 的词表，可用于自动补全或预检。",
      "Check membership in the SDK’s set of "+en+" for completion or preflight checks.",
      sdk === "python" ? 'print("'+tag+'" in cf.'+name+')' : 'C.'+name+'.has("'+tag+'")']);
  }
}
function pythonBook() {
  const book = table(core,extras);
  for (const [name,code] of Object.entries({
    is_name:'cf.is_name("Save_As")', is_tag:'cf.is_tag("reviewed")',
    is_style_identifier:'cf.is_style_identifier("save-as")', normalize_identifier:'cf.normalize_identifier("Save & Load")',
    unique_identifier:'used = {"save"}↵print(cf.unique_identifier("save", used))',
    strip_line_terminator:'body, marks, extra = cf.strip_line_terminator("status: final,")',
    ADVISORY_CATEGORIES:'print("style" in cf.ADVISORY_CATEGORIES)', CANONICAL_VERSION:'print(cf.CANONICAL_VERSION)',
  })) {
    const data = book.get(name) ?? book.get(name.replace(/_(.)/g,(_, c)=>c.toUpperCase()));
    book.set(name,[...data.slice(0,2),code,...data.slice(3)]);
  }
  for (const [key, value] of table(python)) book.set(key,value);
  coreHelpers(book,"python");
  for (const [slug,zh,en,actionZh,actionEn] of rows(conversions)) {
    const encode = "cv.to_"+slug+"(doc)", source = slug === "dict" ? "data" : "payload";
    const kind = slug === "dict" ? ["可继续编辑的字典","Editable dictionary"] : [zh+" 字符串", en+" string"];
    book.set("to_"+slug,["将文档导出为"+zh+"。"+actionZh+"。","Export a document as "+en+". "+actionEn+".",
      source+" = "+encode+"↵print("+source+(slug==="dict"?".keys()":"[:120]")+")",
      kind[0]+"，调用方负责保存。",kind[1]+". The caller handles storage."]);
    book.set("from_"+slug,["从"+zh+" 恢复资源。"+actionZh+"。","Import "+en+". "+actionEn+".",
      source+" = "+encode+"↵restored = cv.from_"+slug+"("+source+")↵print(restored.header.clan, len(restored.entries()))",
      "新的 CliffDocument。按完整键对照原稿，再决定是否合并。","A new CliffDocument. Compare canonical IDs with the original before merging."]);
  }
  return book;
}
const failures = `
CliffI18nError|运行时读写或查询失败的公共基类|Base error for runtime lookup and edits|I|"Invalid catalog"
CliffAmbiguousEntryError|短键命中多个条目，请展示候选完整键供选择|Ambiguous short ID. Offer the full candidates|I|"back", ["demo.settings.video.back", "demo.settings.audio.back"]
CliffDuplicateEntryError|同一语言目录内再次登记相同完整键|Duplicate canonical ID in one locale|I|key, "zh-CN"
CliffIcuError|一条消息格式化失败，保留模式和具体原因|Pattern formatting failure with the original message and reason|I|"{name}", "Missing name"
CliffMissingEntryError|缺键策略为 throw 时报告缺失的键和语言|Missing ID and locale under the throw policy|I|key, "zh-CN"
CliffMissingMetadataError|新建或渲染消息时缺少必要的元数据|Missing metadata needed for creating or rendering a message|I|key, ["type"]
CliffScopeError|查询作用域缺失或无效，需补充项目与家族|Incomplete scope. Check namespace and clan|I|"Missing clan", { namespace: "demo" }
CliffScopeMismatchError|显式键与绑定的作用域不一致|Explicit ID outside the bound scope|I|"other.settings.video.back", scope, "demo"
CliffPluginError|扫描文件或转换模块失败，可保留底层异常|Resource scanning or module transform failure with an optional cause|V|"Invalid resource", { cause: new Error("Missing ID") }
CliffTranslateError|翻译客户端各类失败的公共捕获类型|Base failure for translation client operations|X|"Job failed"
DeepSeekConfigError|缺少请求必需配置，发起请求前先检查凭据|Missing configuration such as credentials before a request|X|"Missing key"
DeepSeekHttpError|服务返回非成功状态，按状态码判断是否重试|Unsuccessful HTTP response. Check the status before retrying|X|429, "Rate limited"
TranslationParseError|回稿无法解析，保留原回复供人工核对|Unparseable translation reply with its original content|X|"Invalid output", "Unexpected reply"
TranslationValidationError|回稿未通过检查，合并前处理诊断|Reply that failed validation. Review diagnostics before merging|X|C.validate("invalid"), "invalid"
`;

function javascriptBook() {
  const book = table(core,extras,functions,models,actions,tools);
  coreHelpers(book,"javascript");
  for (const [key,zh,en,lib,args] of rows(failures)) {
    book.set(key,[zh+"。",en+".","const failure = new "+lib+"."+key+"("+args+");↵console.log(failure.message);",
      "对应的异常实例，可用 instanceof 区分。","Typed error instance, distinguishable with instanceof."]);
  }
  for (const [kind,zh,en,tag] of rows(`
Type|文本用途|text role|label
Status|审校状态|review stage|translated
Variant|文档用途|document variant|glossary
Emotion|语气|tone|calm
`)) {
    const type=kind+"Tag", dict=kind.toUpperCase();
    book.set(dict,["按名称取得 SDK 支持的"+zh+"常量，避免手写拼写错误。","Named "+en+" constants for typo-safe assignments.","console.log(I."+dict+"."+tag+")"]);
    book.set(type,["限制传入的"+zh+"只能使用该版本词表中的值。","Constrain a "+en+" to a value in this release’s vocabulary.",'const value: I.'+type+' = "'+tag+'";']);
    book.set("is"+type,["按"+zh+"词表检查外部输入并收窄类型。","Narrow a string using the "+en+" vocabulary.",'I.is'+type+'("'+tag+'")',"合法时为 true，否则为 false。","True for a recognized tag, false otherwise."]);
    book.set("assert"+type,["需要立即拒绝未知"+zh+"时使用。","Require a valid "+en+" before proceeding.",'I.assert'+type+'("'+tag+'")',"返回合法的标签，非法值抛错。","Validated tag. Throws for an unrecognized value."]);
  }
  for (const [name,zh,en,args] of rows(setters)) {
    const start=name==="source"?'t("back")':name==="typeFromGroup"?'t("back").source("Back")':'t("back").source("Back")'+(name==="type"?"":'.type("label")');
    const article=[zh+"。调用后仍需提交才能加入目录。",en+". Commit separately to update the catalog.",start+"."+name+"("+args+")",
      "带有这次设置的消息构建器，可继续链式调用。","Message builder with this setting, ready for chaining."];
    for(const type of ["MessageBuilder","MessageBuilderImpl"])book.set(type+"."+name,article);
  }
  return book;
}

function dotnetBook() {
  const book = table(dotnet,runtime,authoring);
  coreHelpers(book,"dotnet");
  for (const [name,zh,en] of rows(`
Android|Android XML 字符串。检查资源名和 XML 转义|Android strings XML. Check resource names and XML escaping
Csv|CSV 表格。保留列名和多行单元格引号|CSV tables. Preserve column headings and multiline quoting
Fluent|Fluent FTL。复查选择器和占位符的保留情况|Fluent FTL. Review selectors and placeholders
Ios|iOS .strings。复查键名和换行转义|iOS .strings. Review keys and escaped newlines
Json|JSON 资源。核对键路径与元数据选项|JSON resources. Review key paths and metadata options
Po|gettext PO。核对上下文键和原译文配对|gettext PO. Check context keys and source/target pairs
Xliff|XLIFF 交换文件。检查单元 ID 和语言方向|XLIFF exchange files. Check unit IDs and language direction
Yaml|YAML 资源。检查键的层级和字符串类型|YAML resources. Check key nesting and string types
I|当前适配器所支持的格式。先检查 FormatName|the adapter’s format. Inspect FormatName first
`)) {
    const type = name+"ResourceConverter";
    const start = name === "I" ? "IResourceConverter adapter = new PoResourceConverter();" : "var adapter = new "+type+"();";
    if(name!=="I")book.set(type,["双向转换 "+zh+"。","Read and write "+en+".",start+"↵Console.WriteLine(adapter.FileExtension);"]);
    book.set(type+".Read",["读取 "+zh+"。缺失字段由读取选项补充。","Import "+en+". Supply missing metadata through the read options.",
      start+"↵string data = adapter.Write(doc);↵var result = adapter.Read(data, readOptions);↵Console.WriteLine(result.HasErrors);",
      "含 Document 和 Diagnostics 的导入结果。核对完整键后再合并。","Result with Document and Diagnostics. Compare canonical IDs before merging."]);
    book.set(type+".Write",["导出为 "+zh+"。","Export to "+en+".",
      start+"↵string data = adapter.Write(doc, new ResourceWriteOptions { UseTarget = true });",
      "转换后的资源文本，需自行保存。","Converted resource text for the caller to store."]);
  }
  for (const [name,zh,en] of rows(`
Info|信息|informational
Warning|警告|warning
Error|错误|error
`)) book.set("CliffDiagnostic."+name,["用稳定代码和可选位置创建一条"+zh+"诊断。","Create an "+en+" finding with a stable code and optional location.",
    'var issue = CliffDiagnostic.'+name+'("demo.review", "Check translation", 9);',"Severity 已设置的诊断对象。","Diagnostic with severity set."]);
  for (const owner of ["CliffI18n","IcuMessageFormat"]) for (const name of ["Format","FormatToParts"]) {
    const parts=name.endsWith("Parts"), call=(owner==="CliffI18n"?"app":owner)+"."+name;
    const runtime = owner === "CliffI18n";
    const output = parts ? ["按渲染顺序排列的片段。", "Ordered display segments. "] : ["替换参数后的文本。", "Text with substituted values. "];
    const failure = runtime
      ? ["遇到 IcuFormatException 时记录诊断，并返回"+(parts?"包含原消息的单个字面量片段。":"原消息。"),
         "An IcuFormatException records a diagnostic and returns "+(parts?"one literal part containing the original message.":"the original message.")]
      : ["格式化错误可通过 IcuFormatException 捕获。","Catch IcuFormatException to handle formatting errors."];
    const action = parts ? ["保留参数边界，便于逐段设置样式。","Preserve argument boundaries for styling."] :
      ["将参数插入消息，得到可直接显示的文案。","Substitute arguments to produce a display string."];
    for (const explicit of [false, true]) {
      const mode = explicit ? ["使用传入的 ICU 配置，按本次调用选择语言和自定义函数。","Supply ICU options for this call’s locale and custom functions. "] :
        runtime ? ["省略语言时使用实例的当前语言。","Omit the locale to use the instance’s active locale. "] :
        ["使用指定语言，省略时默认使用 en-US。","Use the requested locale, defaulting to en-US. "];
      const option = explicit ? 'IcuFormatOptions.ForLocale("en-US")' : '"en-US"';
      const selector = explicit ? "(message,parameters,options)" : "";
      book.set(owner+"."+name+selector,[mode[0]+action[0],mode[1]+action[1],
        'var result = '+call+'("Hello, {name}", values, '+option+');',
        output[0]+failure[0],output[1]+failure[1]]);
    }
  }
  for(const op of ["<","<=",">",">="]) book.set("operator "+op,["按主次版本比较左右两个值，使用 "+op+" 关系。","Compare major and minor components with "+op+".","bool matches = doc.SpecVersion "+op+" CliffVersion.V1_0;","关系成立时为 true。","True if the comparison holds."]);
  const parent = {
    CliffCatalogBuilder:"builder",CliffCatalogSetBuilder:"multi",
    CliffEntryBuilder:'builder.Group("video").Entry("back")',
    CliffGroupBuilder:'builder.Group("video")',
    CliffCatalogSetEntryBuilder:'multi.Group("video").Entry("back")',
    CliffCatalogSetGroupBuilder:'multi.Group("video")',
  };
  for (const [owner,receiver] of Object.entries(parent)) {
    const many=owner.includes("Set");
    const group = owner.includes("Group");
    const item=owner.includes("Entry");
    const prefix = many?"multi":"builder";
    for (const [name,zh,en,values] of rows(csSetters)) {
      const args=name==="Target" && many ? '"zh-CN", '+values : values;
      book.set(owner+"."+name,[zh+"，作用于当前"+(item?"条目":group?"分组":"目录")+"。",en+" for the current "+(item?"entry":group?"section":"catalog")+".",
        receiver+"."+name+"("+args+");","返回当前构建器，供继续设置其他字段。","Same builder for further changes."]);
    }
    book.set(owner+".End",["结束当前"+(item?"条目":"分组")+"的配置，回到上一级。","Finish this "+(item?"entry":"section")+" and resume the parent.",
      "var parent = "+receiver+".End();",item?"所属分组的构建器。":"所属目录的构建器。",item?"Owning group builder.":"Owning catalog builder."]);
    book.set(owner+".Group",["根据完整路径选择分组，继续设置共享字段或添加条目。","Select a section by its full path to set shared fields or add entries.",
      "var section = "+receiver+'.Group("audio");↵section.Type("label");',
      "绑定到指定路径的组构建器。","A group builder bound to that path."]);
    book.set(owner+".Group(path,configure)",["选择组并执行配置回调，适合在同一条调用链里配置多个组。","Select a section and configure it in a callback. Chain calls to define multiple sections.",
      'var catalog = '+prefix+'.Group("screen", g => g.Type("label"));',
      "配置完成后返回当前目录构建器。","The current catalog builder after the callback completes."]);
    book.set(owner+".Entry",group || item ?
      ["按局部名称开始同组的新条目，继续提供原文和用途。","Start another local ID in the same group, then supply source and role.",
        "var next = "+receiver+'.Entry("apply").Source("Apply");',"对应的条目构建器。","Builder for the selected entry."]:
      ["按组路径和局部键直接添加一条共享原文。条目使用组级默认值。","Add shared source text by group path and local ID. The entry inherits group defaults.",
        'multi.Entry("video", "apply", "Apply");',
        "多语言目录构建器。","Multilingual catalog builder."]);
  }
  book.set("CliffCatalogSetBuilder.Entry(groupPath,id,configure)",[
    "在指定组中配置一条跨语言共享的消息，回调可同时设置原文和用途。",
    "Configure a shared message in a group. The callback can set both its source and its role.",
    'multi.Entry("video", "reset", e => e.Source("Reset").Type("verb"));',
    "配置完成后返回多语言目录构建器。","Multilingual catalog builder after configuration."]);
  return book;
}
const books={javascript:javascriptBook(),dotnet:dotnetBook(),python:pythonBook()};
export function article(sdk, group, item, method) {
  const book=books[sdk];
  if(!method) {
    if(group==="translate" && item.name==="StatusTag")return ["为翻译结果指定有效状态。自动翻译一般使用 translated。","Select a valid output stage. Machine translations normally use translated.",'const status: X.StatusTag = "translated";'];
    return book.get(item.name);
  }
  const key=item.name+"."+method.name;
  if(sdk==="dotnet" && method.name==="ToString") {
    const name=item.name;
    const version=name==="CliffVersion";
    const builder=name==="CliffMessageBuilder";
    const sample=version?"doc.SpecVersion":builder?"msg":"instance";
    return [version?"按主次版本显示格式版本。":builder?"以当前语言渲染条目。":"把 "+name+" 的值写成人可读的调试文本。",
      version?"Display major and minor version.":builder?"Render the message in the active locale.":"Format "+name+" values for debugging.",
      sample==="instance"?"string Describe("+name+" instance) => instance.ToString();":"string output = "+sample+".ToString();",
      version?"版本字符串。":builder?"当前显示文本。":"调试用字符串，不用作持久化格式。",
      version?"Version string.":builder?"Display text.":"Diagnostic string, unsuitable for persistence."];
  }
  const overload = key+"("+method.args.map(arg => arg.name).join(",")+")";
  const row=book.get(overload) ?? book.get(key) ?? (item.name==="Catalog" && method.name==="validate" ? book.get("I18n.validate") : book.get(method.name));
  if(!row)return;
  let [zh,en,code,rz,re]=row;
  if(item.name==="Catalog")code=code.replaceAll("app.","catalog.");
  if(item.name==="I18nRuntime")code=code.replaceAll("app.","runtime.");
  if(item.name==="MessageBuilderImpl")code=code.replace(/\bt\("(\w+)"\)/g,'new I.MessageBuilderImpl(runtime, scope, "$1")');
  return [zh,en,code,rz,re];
}
