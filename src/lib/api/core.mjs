// Columns: API, purpose (zh/en), example, result (zh/en).
// Examples use the setup on the selected page. Each one starts with a fresh document.
export const core = String.raw`
parse|严格解析完整文件，保留版本、组顺序和条目位置。提取后还应校验业务约束。|Read the whole file with its declared grammar, section order and locations. Check semantics separately after extraction.|const loaded = C.parse(text, { path, maxEntries: 500 });|可编辑的文档。结构错误抛出 CliffParseError，检查 line 和 text。|Editable document. On structural failure catch CliffParseError and inspect line and text.
parseInternal|直接调用底层解析路径，单独控制是否启用修复。常规导入优先用 parseTolerant 取得完整报告。|Invoke the low-level reader with an explicit repair switch. Prefer parseTolerant for a checked import report.|C.parseInternal(text, { path }, false)|原始文档模型。不可恢复的输入仍会抛错。|Raw document model. Unrecoverable input still throws.
Parser|对已分行的内容执行一次顺序读取。文件解码和行切分由调用方负责。|Read a prepared sequence of lines once. The caller handles decoding and line splitting.|const reader = new C.Parser(text.split("\n"), {}, false);↵reader.run();|持有当前位置和读取选项的解析器实例。|Reader instance holding cursor state and options.
Parser.run|从当前读取位置处理头部、分组和条目，遇到结构错误时中止。|Consume header, group and entry lines from the current cursor. Structural errors stop the scan.|new C.Parser(text.split("\n"), {}, false).run()|包含本次扫描结果的文档。新输入请另建解析器。|Document from this scan. Create another reader for new input.
parseTolerant|按版本允许的规则修复可识别的偏差，再校验所得文档。保留原稿对照修复记录。|Apply only the repairs allowed for the declared version and check the result. Keep the original for comparison.|const { document, corrections } = C.parseTolerant(text, { path });↵console.table(corrections);|文档和有序的修复记录。未解决的语义错误会触发 CliffValidationError。|Document and ordered repairs. Remaining semantic errors raise CliffValidationError.
serialize|将内存模型写成规范文本，统一引号和行尾。注释和原始空白不会保留。|Write canonical text with normalized quoting and line endings. Original comments and whitespace are discarded.|const output = C.serialize(doc);↵C.parse(output);|完整文件字符串，不写磁盘。模型无法表示时会抛错。|Complete file as a string. No disk write. Unrepresentable models can throw.
validate|从原始输入同时检查结构、必填项、标签和状态。需要原始错误行时使用。|Check syntax, required fields, tags and states against the original text. Use for editor diagnostics.|const findings = C.validate(text, { path, checkLayout: true });↵console.table(findings);|诊断数组。可能只有建议，用 hasErrors 判断是否阻断。|Findings, possibly only advisories. Test with hasErrors before blocking delivery.
validateDocument|在修改条目后直接检查内存中的字段、身份和约束，不重新读取磁盘。|Check identities, fields and constraints in an edited in-memory model without reading the file again.|entry.status = "translated";↵C.validateDocument(doc, { checkWidth: true })|当前模型的诊断数组。无法重建解析时已丢弃的排版错误。|Diagnostics for the model. Layout lost during parsing cannot be reconstructed.
hasErrors|把一组诊断转换成构建是否应停止的判断。|Decide whether a collection of findings should stop the build.|if (C.hasErrors(C.validate(text))) throw Error("Invalid file");|存在至少一个非建议类问题时为 true，空列表为 false。|True for at least one non-advisory issue. False for an empty list.
isAdvisory|区分提示和必须处理的错误，便于编辑器分栏显示。|Separate advisory findings from blocking errors in an editor.|C.validate(text).filter(C.isAdvisory)|单条诊断属于建议类别时为 true。|True if the supplied issue is advisory.
createDocument|从空模型开始构造资源，随后填写语言、家族和分组。|Start an empty catalog, then supply its languages, family and groups.|const fresh = C.createDocument("@VERSION");↵fresh.header.clan = "settings";|独立的可变文档，未填必需字段时不能交付。|Fresh mutable document. Required fields still need values.
createHeader|为新文件分配独立的头部和空的依赖列表。|Allocate independent header fields and an empty dependency list for a new file.|const header = C.createHeader();↵Object.assign(header, identity);|待填充的头部，尚未关联任何组。|Header ready for editing, independent of any group.
createExtensions|创建仅存放项目扩展字段的键值容器。|Allocate a map for project-specific extension fields.|const extra = C.createExtensions();↵extra["x-owner"] = '"menus"';|可填入 x- 字段的空记录。|Empty record for x- fields.
canonicalId|把四段身份按顺序组合，供不同语言之间稳定匹配。不会查询资源是否存在。|Join identity segments in order for matching across locales. This does not look up the resource.|C.canonicalId("demo", "settings", "video", "resolution")|示例得到 demo.settings.video.resolution。|The example produces demo.settings.video.resolution.
canonicalExtension|检查一个扩展值的词法写法并整理字符串或列表的引号与空白。|Check the lexical form of one extension value and normalize string or list quoting and spacing.|C.canonicalExtension("'menus'")|能直接写到扩展字段右侧的规范文本。非法值抛错。|Canonical right-hand side for the extension. Invalid syntax throws.
displayWidth|按显示格估算文本占用，适合先筛出可能溢出的短标签。|Estimate display cells to flag short labels that may overflow.|C.displayWidth("确定")|格数，本例为 4。实际像素宽度取决于字体。|Cell count, 4 here. Pixel width depends on the font.
checkRenderedWidth|比较动态消息各分支的实际输出，区分未测完、没有译文和确定超宽。|Compare rendered branches, keeping incomplete coverage and absent translations separate from overflow.|C.checkRenderedWidth(6, ["打开", "打开订单"], { covered: true })|status 为 pass、fail、incomplete 或 not-applicable，cells 为可确定的最宽格数。本例 fail，8 格。|Status is pass, fail, incomplete or not-applicable. Cells is the widest known result. This example fails at 8.
inspectIdentity|汇总重复的组路径和完整键，保留首次位置。读取中途停止时要标明检查不完整。|Collect duplicate paths and qualified IDs with first occurrences. Mark interrupted scans as incomplete.|C.inspectIdentity(doc, true).batches|含 occurrences、coverage 和分批冲突信息的对象。|An object with occurrences, coverage and conflict batches.
resolveEntry|按文档版本合并头部、祖先、当前组和条目声明，正确处理显式清除。|Resolve header, ancestors, section and entry under the document version, honoring explicit clears.|const fields = C.resolveEntry(doc, group, entry);↵console.log(fields.context, fields.maxWidth);|生效的 format、context、type、emotion 和 maxWidth。原始声明仍保留。|Effective format, context, type, emotion and maxWidth. Declarations remain intact.
prepareMf2|在临时语法树中合并重复属性，保留最后一次声明，并校验 MF2 消息。|Keep the last repeated attribute in a temporary syntax tree and validate the MF2 pattern.|C.prepareMf2("Hello, {$name}!")|重新输出的 MF2 模式。语法或语义不合法会抛错。|Re-emitted MF2 pattern. Invalid syntax or semantics throws.
isName|检查单段标识符的允许字符。导入带点路径时需先按段拆开。|Test allowed characters in one identifier. Split dotted paths before checking.|C.isName("Save_As")|符合名称词法时为 true，不保证当前版本可用或键唯一。|True for a lexical name. Version rules and uniqueness are separate.
isTag|检查裸标签的字符形状。确认具体标签还要查对应词表。|Test the spelling of a bare tag. Check the field vocabulary separately.|C.isTag("reviewed")|符合标签词法的布尔值。|Boolean indicating a lexical tag.
isStyleIdentifier|按推荐的命名风格检查名称，可用于提示作者改进新键。|Check a proposed key against the recommended naming style.|C.isStyleIdentifier("save-as")|风格相符时为真。风格偏差本身不代表语法错误。|True for the recommended style. A style issue alone is not a syntax error.
hasStyleObligation|判断名称是否需要参与风格检查，跳过以数字开头的位置标记。|Decide whether style checking applies, exempting leading numeric positions.|C.hasStyleObligation("100")|应检查时为 true，本例为 false。|True when subject to style checking. False here.
isWellFormedString|查找未配对的 UTF-16 代理项，避免编码时被替换。|Check for unpaired UTF-16 surrogates before encoding text.|C.isWellFormedString("保存")|字符串只含有效序列时为 true。|True if the string has well-formed sequences.
normalizeIdentifier|保留合法原名，把新导入名称中的非法字符归一化。仍需单独检查冲突。|Keep valid names and normalize illegal characters in a new import. Check collisions separately.|C.normalizeIdentifier("Save & Load", "entry")|候选名称，本例为 Save-Load。|Candidate name, Save-Load here.
uniqueIdentifier|在指定集合内分配未占用的名称，冲突时从编号 2 开始尝试，并更新集合。|Reserve an unused name in the supplied set. On collision start suffixes at 2 and mutate the set.|const used = new Set(["save"]);↵C.uniqueIdentifier("save", used)|本例返回 save-2 并加入 used。仅用于新键分配。|Returns save-2 and adds it to used. Use for new keys only.
stripLineTerminator|从一行末尾分离允许的逗号或分号，以便报告多余标点。|Separate trailing commas or semicolons from a single line to diagnose extra punctuation.|C.stripLineTerminator("status: final,")|正文、标点串及多余数量。|Body, terminator string and count of excess marks.
layoutFindings|比较目录式或平铺式资源路径与声明的语言和家族，不打开文件。|Compare a flat or locale-directory path against declared language and clan without opening it.|C.layoutFindings(path, "settings", "zh-CN")|布局问题列表，匹配时为空。|Layout findings, empty for a matching path.
resolveLimits|把指定的资源上限叠加到解析器默认预算上。|Overlay individual resource limits on the parser defaults.|C.resolveLimits({ maxEntries: 200 }).maxEntries|含全部已解析上限的对象，非法上限会被拒绝。|Complete set of effective limits. Invalid limits are rejected.
limitError|给超预算事件附上实际值和来源行，便于调用方提出针对性提示。|Attach the observed count and source location to a resource budget failure.|throw C.limitError("maxEntries", 201, "Too many entries", 808)|构造 CliffLimitError。由调用者决定是否抛出。|A CliffLimitError instance. The caller decides whether to throw it.
CliffDocument|一份完整的可编辑文件。修改后用 validateDocument 复查再序列化。|Editable file model. Revalidate after edits before writing it back.|const copy: C.CliffDocument = C.parse(text);↵copy.header.title = "Settings";
CliffHeader|提供跨文件匹配所需的命名空间、家族、源语言和目标语言。|File-wide identity and language pair used for cross-file matching.|const h: C.CliffHeader = doc.header;↵console.log(h.clan, h.targetLanguage);
CliffGroup|把共享语境和默认值绑定到一条完整组路径，条目数组保留作者顺序。|A section with a full path, shared defaults and author-ordered entries.|const section: C.CliffGroup = doc.groups[0];↵console.log(section.path);
CliffEntry|保存一个局部键的原始文本、状态和声明。继承得到的值需要另外计算。|One local ID with raw text, state and declarations. Inherited values require resolution.|const item: C.CliffEntry = group.entries[0];↵console.log(item.target);
CliffInput|文本和 UTF-8 字节共用的输入类型。可直接传给 parse 或 validate。|Union of text and UTF-8 bytes accepted by parse and validate.|const data: C.CliffInput = new TextEncoder().encode(text);↵C.parse(data);
Declarations|记录 1.2 的声明位置和运算符。清除、覆盖与省略会影响下次继承。|Declaration data in 1.2. Clearing, replacing and omitting have different effects on later inheritance.|const local: C.Declarations = entry;↵console.log(local.operations);
MessageDialect|为同一条目的原文和译文指定共同的消息解释方式。|Select the shared grammar for an entry’s source and target.|const dialect: C.MessageDialect = "mf1";↵entry.format = dialect;
Conflict|按重复组或完整键收集位置，展示给作者时包含首次声明。|Locations grouped by duplicate section or ID. Show the first declaration too.|const conflicts: C.Conflict[][] = C.inspectIdentity(doc).batches;
Correction|保留一次修复的证据，行号指向原始输入。|Evidence of a repair with a location in the original input.|const fixes: C.Correction[] = C.parseTolerant(text).corrections;
CorrectionCategory|限制宽容解析器报告的修复种类，不能据此启用任意版本的修复。|Repair category for reporting. The file version determines which repairs are allowed.|const repair: C.CorrectionCategory = "tag-quote";
ParseOptions|为内存读取设置来源路径和单项资源上限。|Attach a source path and resource budgets to an in-memory parse.|const opts: C.ParseOptions = { path, maxEntries: 200 };↵C.parse(text, opts);
ParseErrorOptions|给语法错误附加原始行和类别，编辑器可据此定位。|Location and category for an editor to highlight a syntax error.|const loc: C.ParseErrorOptions = { line: 7, text: "<>" };↵new C.CliffParseError("Missing ID", loc);
TolerantParseOptions|配置修复时的预算与旧版键碰撞处理。需要人工复核时选择 error。|Limits and legacy collision behavior for repairs. Choose error for manual review.|const opts: C.TolerantParseOptions = { onIdCollision: "error" };↵C.parseTolerant(text, opts);
TolerantParseResult|同时保留文档与修复记录，用于人工审校和严格读回。|Pair a repaired document with its audit trail for review and strict re-reading.|const result: C.TolerantParseResult = C.parseTolerant(text);↵C.validateDocument(result.document);
ValidateOptions|控制从文本开始的校验，包括路径、风格、宽度和修复策略。|Validation options for raw text, including layout, style, width and repair policy.|const opts: C.ValidateOptions = { path, checkLayout: true };↵C.validate(text, opts);
ValidateDocumentOptions|控制模型校验中额外的布局、风格和宽度检查。|Additional layout, style and width checks on an existing model.|const opts: C.ValidateDocumentOptions = { checkWidth: true };↵C.validateDocument(doc, opts);
ValidationIssue|表示一个可定位的问题。根据 category 分类，给作者显示 message 和原始行。|One located finding. Route by category and show the author the message and source line.|const issues: C.ValidationIssue[] = C.validate(text);↵issues.forEach(i => console.log(i.line, i.message));
IssueCategory|校验器用于划分语法、语义、警告等问题的类别集合。|Diagnostic categories for routing syntax, semantic and advisory findings.|const category: C.IssueCategory = "syntax";
SerializeOptions|选择输出的文件版本，跨版本写回后应检查声明和完整键。|Select the output grammar. Compare declarations and IDs after a version change.|const opts: C.SerializeOptions = { version: "@VERSION" };↵C.serialize(doc, opts);
SpecVersion|该 SDK 支持的文件版本字符串，区别于包版本。|Supported file version literal, independent of the SDK release.|const spec: C.SpecVersion = "@VERSION";↵C.createDocument(spec);
ResourceLimits|在接收外部文件时限定解析工作量。只需提供要收紧的上限。|Bound the cost of reading external input. Supply only the budgets to tighten.|const budget: C.ResourceLimits = { maxEntries: 500 };↵C.parse(text, budget);
ResolvedLimits|补齐默认值后的完整预算，可用于报告实际限制。|Complete budget after applying defaults, useful for diagnostics.|const limits: C.ResolvedLimits = C.resolveLimits();↵console.log(limits.maxBytes);
TerminatorSplit|保留去掉行尾标点的正文，同时记录原来的标点和超额数量。|Line body, original terminators and excess count after splitting.|const split: C.TerminatorSplit = C.stripLineTerminator("status: final,");↵console.log(split.body);
LayoutFinding|描述文件名或父目录与头部身份不一致的位置。|Describes a mismatch between path and declared identity.|const warnings: C.LayoutFinding[] = C.layoutFindings("wrong.cliff", "settings", "zh-CN");
`;

export const extras = String.raw`
CliffError|捕获核心 SDK 错误的公共基类。需要行号时再判断是否属于 CliffParseError。|Common base for SDK failures. Narrow to a parse error before using source locations.|new C.CliffError("Cannot read resource")|保留错误消息和可选原因的异常。|Error with message and optional cause.
CliffModelError|表示内存模型不能按要求写出，例如字段值无法表示。|Signals a model that cannot be written as requested, such as an unrepresentable field.|new C.CliffModelError("Invalid entry")|可在序列化边界捕获的模型异常。|Model error for handling at the serialization boundary.
CliffParseError|给读取失败附上原文位置，常用于编辑器标红。|Attach a location to a read failure for editor highlighting.|new C.CliffParseError("Expected ID", { line: 7, text: "<>" })|含行号、类别和原文的异常。|Error with line, category and offending text.
CliffValidationError|把修复后仍未解决的问题作为一组抛出。|Report unresolved validation issues together after attempted repairs.|new C.CliffValidationError(C.validate("CLIFF 9.0"), [])|含问题列表和修复记录的异常。|Exception carrying findings and repair history.
CliffLimitError|指明读取时超出的资源预算，避免将资源限制误报成语法问题。|Identify the exhausted reader budget separately from malformed input.|new C.CliffLimitError("Too many entries", { limit: "maxEntries", observed: 201 })|可读取 limit 和 observed 的异常。|Exception exposing the limit name and observed count.
UnsupportedSpecVersion|报告当前 SDK 无法解释的版本行，供调用方选择兼容读取器。|Report an unsupported declaration so the caller can choose a compatible reader.|new C.UnsupportedSpecVersion("Unknown version", { declared: "9.0", supported: C.SUPPORTED_VERSIONS })|包含输入版本和可接受版本的异常。|Exception with the declared and supported versions.
ADVISORY_CATEGORIES|枚举不单独阻断交付的诊断类别。按类别分组时使用。|Advisory categories that alone do not block delivery. Use when grouping findings.|C.ADVISORY_CATEGORIES.includes("style")
CANONICAL_VERSION|新建文档的规范版本。打开已有文件时以实际声明为准。|Canonical version for new files. Keep the declaration of an existing file.|console.log(C.CANONICAL_VERSION)
SUPPORTED_VERSIONS|在提示用户选择导入版本时列出此包接受的版本。|Versions accepted by this reader, useful for import choices.|console.log(C.SUPPORTED_VERSIONS)
DEFAULT_LIMITS|查看未传选项时生效的各项预算。修改预算请传入新的选项。|Default reader budgets. Provide overrides in options rather than changing this object.|console.log(C.DEFAULT_LIMITS.maxEntries)
NAME_RE|匹配单段标识符，不能用于验证整条点分路径。|Regular expression for a single name segment, excluding dotted paths.|C.NAME_RE.test("video")
NAME_CHAR_CLASS|提供合法标识符字符集合，供自定义词法扫描器组合正则。|Character class fragment for composing a custom identifier scanner.|new RegExp("^" + C.NAME_CHAR_CLASS + "+$").test("video")
TAG_NAME_RE|检查标签是否使用规定的拼写形式，仍需核对实际词表。|Match tag spelling before checking vocabulary membership.|C.TAG_NAME_RE.test("proper-noun")
LANG_RE|对语言标签做词法预检，不能据此判断运行时是否提供该语言。|Check language tag shape independently of runtime locale availability.|C.LANG_RE.test("zh-CN")
FALLBACK_NAMES|名称归一化后为空时，按标识符类型选择的保底名称。|Fallback stems by identifier category for imports that normalize to nothing.|console.log(C.FALLBACK_NAMES.entry)
TAG_VOCABULARIES|把字段名映射到允许的值集合，用于选择器和自动补全。|Lookup from a field name to allowed values for completion menus.|C.TAG_VOCABULARIES.get("status")?.has("final")
`;
export const sets = `
STATUS_TAGS|工作流状态|workflow states|reviewed
TYPE_TAGS|文本用途标签|text role tags|label
GLOSSARY_TYPES|适合术语表的词和短语类型|word and phrase roles for glossary terms|noun
EMOTION_TAGS|语气列表的成员|tone tags|calm
SPEECH_TYPES|采用中性默认语气的类型|roles with neutral default tone|dialogue
VARIANT_TAGS|文件用途|document variants|glossary
HEADER_KEYS|头部的基础字段|base header fields|namespace
GROUP_KEYS|组的基础字段|base section fields|context
ENTRY_KEYS|条目的基础字段|base entry fields|source
INT_KEYS|需要整数的字段|integer-valued fields|max-width
LANG_KEYS|需要语言标签的字段|language fields|target-language
LIST_KEYS|需要方括号列表的字段|list fields|reference
NAME_KEYS|使用裸名称的字段|bare-name fields|clan
STRING_KEYS|使用引号文本的字段|quoted string fields|target
TAG_KEYS|使用单个标签的字段|single-tag fields|status
`;
export const effective = `
Context|语境。依次考虑组说明和条目说明|context using group and entry guidance|合并的文本|Combined text
Type|用途。条目值优先于当前组默认值|role with an entry override over its section default|生效的类型，缺失时为空|Effective type, absent if missing
Emotion|语气。缺省时根据类型决定默认语气|tone, deriving defaults from the role when absent|生效的语气列表|Effective tone list
MaxWidth|最大显示宽度。条目约束优先|width limit with priority given to the entry|最大格数，没有限制时为空|Maximum cells, absent when unrestricted
`;
