// The type and default come from the release. These notes explain what the
// value means. A qualified key takes priority over the shared meaning.
export const terms = `
namespace|区分不同项目的键前缀，示例为 demo。|Project prefix of the key, demo in the example.
clan|同一批资源的家族名，示例为 settings。|Resource family shared by the translations, here settings.
id|组内局部名，保留大小写，不含组路径。|Case-sensitive local name without a group path.
groupPath|用点分段的完整组路径，例如 video.advanced。|Full dotted section path, such as video.advanced.
group|要限定的组路径，例 video。|Group path used to narrow the lookup, such as video.
groupRef|条目所属的组对象，包含共享字段。|Owning section with the shared fields.
entry|组中的原始条目对象，保留局部声明。|Entry object from that group with its local declarations.
entries|保持文件顺序的条目集合。|Entries in document order.
groups|按文件顺序排列的组及其条目。|Sections and their entries in file order.
header|文件级身份、语言对和翻译要求。|File identity, language pair and translation instructions.
sourceLanguage|原文的 BCP 47 语言标签，如 en-US。|BCP 47 tag of the source text, such as en-US.
targetLanguage|译文的 BCP 47 语言标签，如 zh-CN。|BCP 47 tag for the translation, such as zh-CN.
language locale|要选择的语言和地区，如 zh-CN。|Language and region to select, such as zh-CN.
languages|需要生成资源的目标语言列表。|Target locales to include in the generated catalogs.
localeChain|按优先级排列的候选语言，首个匹配优先。|Candidate locales in lookup order, first match preferred.
fallbackLocale fallbacks|首选语言没有结果时，按顺序尝试的备用语言。|Fallback locales tried when the preferred locale has no result.
specVersion "spec-version"|文件首行声明的格式版本，决定使用哪套语法。|Format version from the first line. Selects the grammar.
version|头部记录的内容版本，可独立于格式版本更新。|Content revision in the header, independent of the grammar.
variant variantTag|standard 用于普通文案，glossary 用于术语。|Use standard for messages and glossary for terminology.
title|供译者识别此文件的标题。|Human-readable catalog title.
info|描述项目受众和背景的文件级说明。|File-wide background and intended audience.
standard|整批译文要遵循的措辞、语气和排版要求。|Wording, tone and layout rules for this translation job.
dependency dependencies|相对于当前文件的参考资料路径，由调用方提供内容。|Relative references to supporting files supplied by the caller.
reference references|可追溯原文位置的文件、行号等来源。|Source locations such as filenames and line numbers.
reviewer|最后一次审校的负责人标识。|Identity of the last reviewer.
source|原文内容，包含消息模式中的参数名。|Source text including any message placeholders.
target|翻译后的文本。缺省与显式空字符串应分开处理。|Translated text. Distinguish an absent target from an empty string.
type entryType defaultType|文案用途标签，例如按钮可用 label，对白用 dialogue。|Text role, such as label for controls or dialogue for speech.
emotion emotions|显式语气列表，例如 calm、polite，省略时检查继承与默认值。|Tone tags such as calm and polite. Omit to use inheritance and defaults.
status entryStatus|工作流阶段，initial、translated、reviewed 或 final。|Workflow stage, initial, translated, reviewed or final.
context|消除歧义的场景说明，会参与语境合并。|Situation that disambiguates the message and contributes to resolved context.
maxWidth cells|以显示格为单位的宽度限制，汉字通常占两格。|Width budget in display cells. A Han character usually occupies two.
format dialect|消息解释方式。普通文本保留花括号，MF1 或 MF2 解释模式。|Message grammar. Plain text keeps braces literal, MF1 or MF2 interprets them.
extensions|以 x- 开头的项目自定义字段，保留原作用域。|Project fields prefixed with x-, local to the declaring scope.
operations|各字段的赋值、替换或清除记录，写回时保留。|Per-field assignment, replacement or clear operations to preserve on write.
marker|解析器保留的原始标记，供位置诊断使用。|Original marker retained for diagnostics.
fieldLines|从字段名到原始行号的映射，由读取器填充。|Reader-populated mapping from field name to source line.
doc document|要处理的文档模型，包含头部、组、条目和版本。|Document model with its header, groups, entries and version.
documents|参与跨文件检查或合并的一组文档。|Documents participating in a cross-file check or merge.
text|待处理的原始文本，保留空白和换行以便定位。|Original text with whitespace and newlines preserved for diagnostics.
input|完整 CLIFF 内容。字节输入须采用 UTF-8。|Complete CLIFF content. Supply UTF-8 for byte input.
lines|按物理行分割的输入，包含首行版本声明。|Physical input lines including the version declaration.
path filePath sourcePath|资源路径。读取函数从这里打开文件，内存解析仅用作来源和布局检查。|Resource path. A loader reads it, an in-memory parser uses it for provenance and layout checks.
paths|按处理顺序列出的资源文件路径。|Resource file paths in processing order.
root|查找或写出资源时使用的根目录。|Root directory for finding or writing resources.
sourceText|读入时保留的文件原文，可用于显示错误位置。|Original file contents for showing error locations.
issue|要判断严重程度的单条校验诊断。|One validation finding to classify by severity.
issues diagnostics|检查产生的诊断。按严重程度决定是否阻止交付。|Findings from the checks. Use severity to decide whether to block delivery.
message|给调用方显示的诊断说明。程序分支应依据分类或代码。|Human-readable diagnostic. Branch on its code or category.
category|诊断或修复类别，适合分类和统计。|Diagnostic or repair category for routing and aggregation.
line|原文行号，从 1 开始。无位置时可能为 0 或缺省。|One-based source line, possibly zero or absent for unlocated findings.
column|行内列号，用于定位原始输入中的问题。|Column of the problem in the original input.
before|修复前的字段或标识符原值。|Original field or identifier before repair.
after|修复后准备写回的值。|Replacement value after repair.
code|机器可读的诊断代码，用于匹配问题类型。|Machine-readable code for matching the kind of problem.
conflict|重复键及其出现位置，普通诊断没有该项。|Duplicate key and occurrences, absent on ordinary findings.
positions|包括首次出现的全部冲突位置。|All conflicting locations, including the first occurrence.
corrections repairs|按发生顺序记录的修复，包含行号及改动前后的值。|Ordered repairs with source lines and before/after values.
declared|输入声明的版本字符串。|Version string encountered in the input.
supported|读取器接受的格式版本列表。|Format versions accepted by the reader.
tolerant|启用该版本允许的有限修复。默认严格读取。|Opt into the limited repairs for this version. Reading is strict by default.
onIdCollision collisionBehavior|旧版归一化后遇到同名时选择报错或消歧，不能用来掩盖 1.2 冲突。|Reject or disambiguate collisions during legacy normalization. Does not authorize renaming 1.2 conflicts.
checkSemantics|宽容解析后是否执行语义校验，关闭时需另行检查。|Run semantic checks after tolerant parsing. Validate separately if disabled.
checkWidth|检查译文的显示格宽度，动态分支还需渲染验证。|Check translation width in cells. Render dynamic branches separately.
checkLayout|比较文件路径与头部中的语言和家族名。|Compare the file path with the language and clan in the header.
style checkStyle|报告命名风格偏差，保留合法的现有键。|Report naming style deviations while keeping valid existing keys.
maxBytes maxDocumentBytes defaultMaxDocumentBytes|允许读入的最大 UTF-8 字节数。|Maximum input size in UTF-8 bytes.
maxLines defaultMaxLines|文件允许包含的物理行数上限。|Maximum number of physical input lines.
maxLineLength defaultMaxLineLength|单个物理行允许的最大长度。|Length limit for one physical line.
maxStringLength defaultMaxStringLength|单个字符串值允许的最大长度。|Maximum size of a single string value.
maxGroupSegments maxGroupPathSegments defaultMaxGroupPathSegments|组路径最多可包含的点分段数。|Maximum number of segments in a dotted group path.
maxListItems defaultMaxListItems|单个列表允许包含的元素数。|Item limit for one list.
maxEntries defaultMaxEntries|整份输入可包含的条目数上限。|Maximum entries allowed across the input.
limits|按名称覆盖资源上限，未指定的上限沿用 SDK 默认值。|Named resource limits. Omitted limits keep SDK defaults.
observed|实际检测到的数量，用来与资源上限比较。|Observed count to compare against the configured resource limit.
complete|只有扫描覆盖完整输入时传 true。部分扫描不能证明键唯一。|Set true only for a complete scan. A partial scan cannot prove uniqueness.
covered|所有可能分支均已渲染时才设为真。漏测时保持默认值。|Set true only after rendering every possible branch. Leave unset for partial coverage.
outputs|每个渲染分支的输出。缺少集合表示无译文，集合内缺值表示未知结果。|Rendered branches. An absent collection means no target, a missing element means an unknown result.
tabSize|制表符对应的格数。未指定时含制表符的宽度可能无法确定。|Cell width for tabs. Without it a tab can leave width unknown.
candidate|新导入的候选键，先完成字符归一化。|Normalized candidate for a newly imported key.
used|同一命名范围中已占用的键集合。成功后会加入新键。|Set of taken names in the same scope. The chosen name is added.
separator sep|键与递增编号之间的连接符，默认连字符。|Separator before the numeric suffix, a hyphen by default.
kind|名称所属的类别，空结果按此选择备用名。|Identifier category used to select a fallback for an empty result.
`;

export const runtime = `
entryId entryIdInput|完整键或由当前作用域补全的条目名。|Full ID or an entry name to complete using the current scope.
entryIds|扫描得到的完整条目键，用于生成提示和检查引用。|Canonical keys discovered for completions and reference checks.
canonical canonicalId|由项目、家族、组路径和局部名组成的完整键。|Fully qualified key including namespace, clan, group path and local name.
key|标识这条资源的键，保留大小写。|Case-sensitive key identifying the resource.
value|所选资源的值。|Value of the selected resource.
candidates|短键可能匹配的完整键，供用户消除歧义。|Canonical matches for an ambiguous short key.
scope|限定查找的项目、家族和可选组路径。|Namespace, clan and optional group path used to constrain lookups.
i18n|已装入翻译资源的运行时实例。|Runtime instance holding the loaded resources.
t|绑定到当前作用域的查询函数。|Lookup function bound to the current scope.
exists|完整键是否在资源目录中。|Whether the catalog contains the resolved key.
ambiguous isAmbiguous|是否有多个可选匹配项。|Whether more than one match is possible.
aliases|别名到完整键的映射，供迁移旧调用点使用。|Alias-to-ID lookup for migrating existing call sites.
knownNamespaces knownClans|目录已索引的名称集合，用来解释部分键。|Names already indexed to interpret partial keys.
defaultGroup|调用者未给出组路径时使用的组。|Group to use when a lookup omits the path.
resources|实例初始化时要装入的翻译资源。|Translation resources to load on initialization.
resource|待载入的文件文本、UTF-8 字节或已解析文档。|File text, UTF-8 bytes or a parsed document to load.
strictEntryIds|对歧义或不匹配的条目键执行严格检查。|Enforce strict resolution for ambiguous or mismatched keys.
diagnostic|本次事件的诊断对象，包含严重程度和相关键。|Finding for this event with severity and related key.
severity|区分信息、警告与错误，决定是否中止处理。|Information, warning or error level used to decide whether to continue.
details|与该诊断相关的附加上下文。|Additional context for this diagnostic.
listener|资源或语言变化后收到通知的回调。|Callback notified when the locale or resources change.
onDiagnostic|收到新诊断时触发的回调，可接入日志或编辑器。|Callback to route new findings to a log or editor.
maxDiagnostics|运行时保留的诊断条数上限，默认 1000。|Runtime diagnostic history limit, 1,000 by default.
requireEmotion|控制全部或指定类型是否必须有语气元数据。|Require tone metadata for all or selected text types.
missing|键缺失时的处理方式，例如显示键、显示原文或抛错。|Missing-key behavior, such as returning the key, source or an error.
enforceMaxWidth|指定渲染结果超宽时是否报告或阻止使用。|Policy for reporting or rejecting rendered overflow.
params parameters defaultParams defaultParameters values|按占位符名提供参数值，数量应传数字。|Values keyed by placeholder name. Supply numeric counts as numbers.
icu|负责分析和渲染消息的实现，可按所需语法选择。|Engine for message analysis and formatting.
currency|货币格式化使用的币种代码，例如 CNY。|Currency code for money formatting, for example CNY.
timeZone|格式化日期和时间用的时区，如 Asia/Shanghai。|Time zone for date and time formatting, such as Asia/Shanghai.
arguments|在消息模式中引用的参数名。|Argument names referenced by the message.
errors|消息解析或格式化错误。结果非空时先检查这些问题。|Message parsing or formatting problems to inspect before using the result.
parts|按显示顺序排列的文本、表达式和标记片段。|Literal, expression and markup segments in display order.
name|要注册或读取的名称，区分大小写。|Case-sensitive name to register or look up.
messageText|格式化失败的原始消息模式。|Original message pattern that failed to render.
detail|导致本次失败的具体原因。|Specific reason for the failure.
previous|上一次写入前的原文、译文和显式状态。|Source, translation and explicit state before the edit.
explicit|调用方明确指定的状态，优先于自动推断。|Status explicitly supplied instead of deriving it from the edit.
from to|状态迁移的起点和终点，依次为当前状态和拟提交状态。|Transition endpoints, current state first and proposed state second.
draft|尚未提交的原文、译文和元数据改动。|Pending changes to the source, target and metadata.
tags|一个或多个合法语气标签，也可传入标签列表。|One or more valid tone tags or arrays of them.
validate|写入或装载时是否校验文档。|Whether to validate on write or load.
overwrite|允许替换哪些已有译文。保留审校内容前先确认覆盖策略。|Controls replacement of existing translations. Check this before editing reviewed text.
parse|交给核心解析器的选项，包括输入上限。|Reader options including input limits.
layout|输出文件在语言目录或平铺布局中的组织方式。|Choice of locale directories or flat filenames.
fields|缺少的元数据字段名，供调用者补全。|Names of missing metadata fields to supply.
`;

export const tooling = `
warnings|导入中发生的名称归一化等可恢复问题。|Recoverable import findings, including normalized names.
valueRole|把输入字符串作为原文或译文写入。|Whether incoming strings represent sources or targets.
keySeparator|拆分外部键时识别的路径分隔符。|Path separator used to split external keys.
keyStyle|导出的键保留哪些路径段，短键可能冲突。|Parts of the path to include in exported keys. Short keys can collide.
fallbackToSource|译文不存在时是否改用原文。|Use source text when a target is absent.
maxDepth|限制嵌套对象的遍历深度。|Traversal depth limit for nested objects.
space indent|JSON 缩进宽度。使用 2 便于审查差异。|JSON indentation width. Two spaces make diffs easier to read.
ensureAscii|设为真会把非 ASCII 字符写成转义序列。|Escape non-ASCII characters when enabled.
preservePatterns|是否在导出时保留 Fluent 模式语法。|Whether to preserve Fluent patterns on export.
legacyDraft|仅在需要兼容旧草案输出时开启。|Enable only when the legacy draft output is needed.
data|由完整结构导出器生成的字典，保留头部及组信息。|Dictionary from the structured exporter, including header and groups.
client|提供 complete 方法和配置的翻译客户端，可注入测试实现。|Client with configuration and a complete method. A test implementation can be injected.
config|应用默认值后的请求配置。日志中应隐藏密钥。|Resolved request settings. Omit secrets from logs.
apiKey|服务端凭据，从运行环境读取，避免打入前端资源。|Server credential from the environment. Keep it out of client bundles.
baseUrl|兼容服务的基础地址，不含具体请求路径。|Base address of the compatible service, excluding the endpoint path.
endpointPath|相对基础地址的补全请求路径。|Completion path relative to the service base URL.
model|本次请求使用或服务返回的模型标识。|Model identifier selected or reported by the service.
temperature|采样温度。较低值通常减小翻译之间的差异。|Sampling temperature. Lower values generally reduce variation.
topP|按累积概率选取候选词元的阈值。|Cumulative probability threshold for nucleus sampling.
maxTokens|单次回复允许生成的最大词元数。|Maximum tokens generated in one response.
thinking|推理开关或结构化的推理选项。|Reasoning toggle or structured reasoning options.
effort|服务支持的推理强度。|Reasoning effort supported by the provider.
timeoutMs|等待单次请求完成的毫秒数。|Milliseconds to wait for one request.
maxRetries|可重试请求在首次失败后允许的重试次数。|Retries allowed after the first recoverable request failure.
retryDelayMs|重试间隔的基准毫秒数。|Base delay between retries in milliseconds.
headers|附加 HTTP 请求头，避免记录敏感值。|Additional HTTP headers. Keep sensitive values out of logs.
fetch|替代默认网络请求的实现，可用于离线测试。|Replacement fetch implementation, useful for offline tests.
requireApiKey|是否在发起请求前强制检查密钥。|Require a key before sending a request.
signal|与 AbortController 关联的取消信号。|Cancellation signal from an AbortController.
finishReason|服务报告的停止原因，检查是否达到输出上限。|Reported stop reason. Check for output truncation.
usage|汇总输入、输出及总词元数的计量记录。|Usage record with input, output and total token counts.
promptTokens|请求输入的词元数。|Tokens consumed by the request.
completionTokens|服务生成的输出词元数。|Tokens in the generated response.
totalTokens|输入和输出合计的词元数。|Combined input and output tokens.
attempts|包含首次请求在内的尝试次数。|Attempts including the initial request.
messages|按发送顺序排列的角色消息数组。|Role-tagged messages in request order.
role|消息角色，决定内容在会话中的用途。|Role determining the message’s part in the conversation.
content|该角色发送的文本。|Text supplied by this role.
instructions|本批翻译的额外要求，例如专名写法。|Extra translation requirements such as spelling of product names.
glossary|供翻译时参考的一份或多份术语资源。|One or more terminology resources for the translation.
batchSize|每次请求包含的最大条目数。|Maximum entries to send per request.
maxRepairAttempts|收到无效回稿后允许的纠错尝试次数。|Repair attempts allowed after an invalid reply.
onProgress|每批翻译进度的接收回调。|Callback receiving batch progress.
batch|当前批次的序号。|Current batch number.
batches totalBatches|任务分出的批次数量。|Number of batches in this job.
raw|未经解析的原始回复，保存前检查是否含敏感文本。|Unparsed response. Check for sensitive text before storing it.
cliff|合并结果序列化后的 CLIFF 文件内容。|Serialized CLIFF text of the merged result.
untranslated|仍未取得译文的键。|IDs still missing translations.
structuralChanges|返回数据中发现的结构改动，合并前逐项核对。|Structural differences to review before accepting a merge.
absolutePath|待扫描文件的绝对路径。|Absolute path of the file to scan.
dir dirs|一个或多个翻译资源目录，相对于项目根目录解析。|One or more resource directories relative to the project root.
include|允许扫描的路径正则表达式。|Pattern matching paths to scan.
exclude|从扫描范围中排除的路径正则表达式。|Pattern matching paths to skip.
virtualModule|应用导入的虚拟模块标识，默认 virtual:cliff。|Virtual import ID used by the application, virtual:cliff by default.
dts|类型声明的输出路径。传 false 可禁用文件输出。|Declaration output path. Pass false to skip writing the file.
typegen|是否生成条目键的 TypeScript 声明。|Generate TypeScript declarations for resource keys.
reloadOnChange|翻译资源变动后是否触发页面重载。|Reload the page after resource changes.
files|提供完整键和路径的扫描结果集合。|Scan results supplying paths and canonical IDs.
children|需要共享该语言实例的 React 子树。|React subtree sharing this runtime.
`;

export const specific = `
CliffSource.resource|送入翻译流程的文本、字节或文档。|Text, bytes or document submitted for translation.
expected|预期匹配的作用域或前缀。|Expected scope or prefix.
index|按完整路径索引的组映射，可在同一份文档内重复使用。|Optional map from full path to group for repeated resolution in the same document.
limit|允许的最大显示格数，缺省表示没有宽度限制。|Maximum allowed display cells, absent for no constraint.
limitError.limit CliffLimitError.limit|触发中止的预算字段名，例如 maxEntries。|Name of the exhausted budget, such as maxEntries.
pluginOptions|插件的资源目录、类型生成和热更新配置。|Plugin settings for scanning, declarations and reloading.
suffix|要匹配的末尾键段，例如 resolution。|Trailing ID segments to match, such as resolution.
tag|待应用的标签，须属于所选字段的词表。|Tag from the vocabulary of the selected field.
locale.tag|只对此次渲染生效的语言标签。|Locale tag for this rendering only.
body|去除行尾分隔符后的字段正文。|Field body without line terminators.
DeepSeekHttpError.body|服务返回的响应正文，可能包含诊断细节。|HTTP response body with potential diagnostic details.
DeepSeekHttpError.status|服务返回的 HTTP 状态码，例如 429。|HTTP response status such as 429.
extra|超过允许数量的行尾标点数。|Number of extra trailing marks.
sourceLanguages|索引中出现过的原文语言列表。|Distinct source languages in the index.
terminators|实际读取到的行尾逗号和分号序列。|Trailing comma and semicolon sequence found in the input.
CliffGroup.path Group.path CliffGroupAttribute.path Group.pathArg inheritedGroup.path|用点分隔的组路径，例 video.advanced。|Dotted section path such as video.advanced.
EntryQuery.target CliffEntryQuery.target|筛选所有、已有译文或缺少译文的记录。|Select all records, present targets or missing targets.
MessageState.source|草稿是否已提供原文。|Whether the draft supplies source text.
MessageState.type|草稿是否已确定有效用途。|Whether the draft supplies a role.
IcuError.type|消息解析或格式化问题的分类。|Kind of parsing or formatting problem.
MessagePart.type MessagePart.kind|区分文本、表达式和标记的片段类型。|Discriminator for literal, expression or markup segments.
MessagePart.value|当前片段的显示文本。|Display text for the current segment.
MessagePart.source IcuError.source|对应的原始表达式或模式片段。|Original expression or pattern fragment.
DeepSeekThinking.type|enabled 开启推理，disabled 关闭。|Use enabled or disabled to select reasoning mode.
TranslateProgress.entries|当前批次包含的条目数量。|Number of entries in the current batch.
MergedTranslation.untranslated|本次合并后仍需翻译的键。|IDs awaiting translation after merging.
JsonExportOptions.value|选择 target 译文或 source 原文。|Select target translations or source strings.
JsonImportOptions.maxEntries|允许导入的条目数量上限。|Maximum imported entries.
buildDocumentFromEntries.entries|按导入顺序提供的 key 和 value 字符串对。|Ordered string key/value pairs to import.
fromCliJson.value isCliffObject.value|待识别的结构化 JSON 对象，需含版本、头部和组。|Structured JSON candidate with version, header and groups.
fromFlatJson.value fromNestedJson.value|普通 JSON 对象，叶节点应为字符串。|Plain JSON object with string leaves.
transformCliffModule.code|待编译的完整 CLIFF 文件内容。|Entire CLIFF file contents to compile.
resolveEntryId.input|局部键、完整键或拆分后的键对象。|Local ID, canonical ID or structured ID.
resolveEntryId.context|用于查找已知前缀和候选键的目录索引。|Catalog index of known prefixes and candidate IDs.
assertCatalogParts.parts addDraft.parts|拆开的项目、家族、组与局部名。写入草稿时还需提供语言对。|Namespace, family, group and ID. Include both languages for draft insertion.
Entry.group effective.group Resolve.group resolveEntry.group canonicalIdArg.group|条目所属的组模型，需与本次文档一致。|Owning section model from the same document.
canonicalId.entryId|组内的局部名，例如 resolution。项目、家族和组路径由前三个参数提供。|Local entry name such as resolution. The first three arguments supply the namespace, clan and group path.
isWellFormedString.text|要逐个检查 UTF-16 码元的完整字符串，允许换行和任意文案。|Entire string to check for valid UTF-16, including arbitrary text and line breaks.
normalizeIdentifier.text|从外部资源导入的原始键，允许包含空格和标点。|Raw key from an external resource. It may include spaces or punctuation.
source.text|新原文或消息模式，例如 Hello, {name}。传入 params 可试渲染。|New source string or pattern such as Hello, {name}. Supply params to preview it.
target.text|当前目标语言的译文，保留原文的占位符名称。|Translation for the active locale, preserving placeholder names from the source.
context.text|给译者的场景说明，例如按钮所在页面和点击效果。|Guidance for translators, such as the screen where a button appears and what it does.
isTypeTag.value assertTypeTag.value|待核对的用途标签，例如 label 或 dialogue。|Role tag to check, such as label or dialogue.
isEmotionTag.value assertEmotionTag.value|待核对的单个语气标签，例如 calm。|Single tone tag to check, such as calm.
isStatusTag.value assertStatusTag.value|待核对的审校阶段，例如 translated 或 reviewed。|Review stage to check, such as translated or reviewed.
isVariantTag.value assertVariantTag.value|待核对的文档用途，例如 glossary。|Document variant to check, such as glossary.
ValidateTranslationSet.documents|同一项目和家族下的平行译本。为每种目标语言提供一份文档。|Parallel translations of one namespace and clan. Supply one document per target locale.
ValidateProject.documents|要作为同一项目检查的全部资源，包含可能重复声明同一键的文件。|All resources in the project, including files that might define the same ID.
AddResult.documents|本次操作装入的文档，可用来追踪每个条目的来源。|Documents loaded by this operation, for tracing entries to their sources.
Catalog.documents CliffI18n.documents|已装入目录的文档。可按语言和文件路径核对加载结果。|Documents loaded in this catalog. Check languages and paths to verify the import.
EntryQuery.locale|指定目标语言标签，传 all 可检索所有语言版本。|Target locale tag. Use all to include every locale.
Group.entry|组中的一个现有条目。|An existing member of the section.
stripLineTerminator.line|一行完整字段文本，含可能的尾随标点。|One field line including any trailing marks.
canonicalExtension.value|带原始引号或列表记号的扩展字段右值。|Extension value with its original quotes or list delimiters.
CliffIdentifier.value isValidName.value isValidTag.value|要检查的单个名称或标签，不要传完整路径。|Single name or tag to check, excluding the path.
count.value|用于选择复数分支的数量。|Numeric count for plural selection.
extension.value|扩展字段的内容，保留所需引号。|Extension payload including required quotes.
format.message formatToParts.message argumentNames.message detectDialect.message analyzePlain.message analyze.message|待分析或渲染的消息模式，如 Hello, {name}。|Message pattern to inspect or render, such as Hello, {name}.
styleSerialize|启用名称风格归一化，可能重写匹配键。默认关闭。|Normalize identifier style, potentially renaming IDs. Off by default.
toXliff.version|目标 XLIFF 版本，默认 2.1。|Destination XLIFF version, 2.1 by default.
SerializeOptions.version|输出语法版本，默认保留输入版本。|Output grammar. Defaults to the document’s declaration.
CliffParseError.text ParseErrorOptions.text ValidationIssue.text limitError.text CliffFormatException.text UnsupportedSpecVersion.text|出错的原始行或相关文本。|Original offending line or relevant text.
parse.text parse_tolerant.text validate.text CliffI18n.Add.text|完整的 CLIFF 文件内容，第一行包含版本声明。保留原始换行以便定位诊断。|Complete CLIFF text with the version on the first line. Preserve line breaks for diagnostics.
inspect_identity.text|要扫描重复标记的原始文件文本。只提供片段时关闭 complete。|Raw document text to scan for repeated markers. Disable complete for excerpts.
displayWidth.text|已经替换完占位符的显示文本，包含空格等实际显示的字符。|Display string after placeholder substitution, including visible spaces.
prepareMf2.text|一条尚未渲染的 MF2 消息模式，保留变量和标记。|One unrendered MF2 pattern with variables and markup intact.
fromJsonString.text from_json.text|序列化后的 JSON 字符串。保留资源层级、字段名和字符串转义。|Serialized JSON text with hierarchy, field names and escapes intact.
from_plain_json.text from_plain_yaml.text|只含键和值的资源文本。通过其他参数补充文件身份和语言对。|Plain key-value resource text. Supply identity and language metadata separately.
from_csv.text|包含表头的 CSV 文本。带引号的多行单元格必须作为一个字段传入。|CSV text including its header. Preserve quotes around multiline cells.
from_po.text|完整的 gettext PO 内容，保留 msgctxt、msgid 和 msgstr 的分组。|Complete gettext PO text with msgctxt, msgid and msgstr grouped together.
from_android_strings.text from_xliff.text|完整的 XML 资源文本，包含根节点。传入前先按文件编码解码。|Complete resource XML with the root element. Decode the file first.
from_ios_strings.text|iOS .strings 文件内容，保留引号、反斜杠转义和条目分隔符。|iOS .strings text including quotes, escapes and entry delimiters.
from_fluent.text|Fluent FTL 资源内容，保留续行缩进和消息标识符。|Fluent FTL resource with continuation indentation and message IDs preserved.
from_yaml.text|YAML 文档字符串，保留层级缩进和多行文本。|YAML document string with indentation and multiline values intact.
Read.text|当前转换器支持的完整资源文本。请先按文件编码解码，路径由调用方处理。|Complete text in the adapter’s format. Decode the file before passing its contents.
CliffI18n.Add.tolerant|设为 true 时允许宽容修复。实例已开启 Tolerant 时，传 false 也不会关闭它。|Enable repairs for this call. False leaves instance-level Tolerant in effect.
CliffLimitError.options|用 limit 指定超出的限制名，observed 记录实际值，可另附出错行和类别。|Set limit to the exceeded budget and observed to its actual value. Optionally include the source line and category.
UnsupportedSpecVersion.options|用 declared 指定输入版本，supported 列出当前 SDK 支持的版本，可另附位置信息。|Set declared to the input version and supported to the versions accepted by this SDK. Optionally include the source location.
`;

export const net = `
culture|资源关联的区域性，或格式化时使用的区域信息。|Culture of the resource or formatting operation.
fileName|输出文件名，含扩展名。|Output filename including the extension.
isNeutral|是否为提供原文的中性资源。|Whether this is the neutral source resource.
targets|按目标语言索引的译文映射。|Translations keyed by target locale.
configure|在当前组或条目构建器上执行的配置回调。|Configuration callback receiving the active group or entry builder.
directory|要扫描或写出的目录，确认读写权限。|Directory to scan or write. Check permissions first.
error|失败原因。Try 方法执行失败时检查此输出。|Failure reason. Inspect this output if the Try operation fails.
existing|保留已有译文和审校进度的基准文档。|Baseline document with existing translations and review decisions.
incoming|携带新声明或术语的候选文档。|Proposed document with new declarations or terms.
formatter|使用输入值、选项和区域信息生成字符串的委托。|Delegate formatting a value with options and culture.
innerException|导致本次失败的原始异常。|Underlying cause of the failure.
left right other|要比较的格式版本，依次比较主版本和次版本。|Version operand compared by major then minor component.
major|主版本号，如 1.2 中的 1。|Major component, 1 in 1.2.
minor|次版本号，如 1.2 中的 2。|Minor component, 2 in 1.2.
neutralPath|中性 RESX 文件路径。|Path to the neutral RESX file.
neutralResx|中性 RESX 的完整 XML 文本。|Complete neutral RESX XML.
position|出错表达式在模式中的位置。|Error position in the message pattern.
projectRoot|允许访问的项目根目录。|Allowed project root directory.
query|筛选记录所需的命名空间、语言与状态等条件。|Record filters such as namespace, locale and status.
quote|包围原始文本的单引号或双引号字符。|Original single or double quote delimiter.
relativePath|根目录内的相对文件路径。|Relative file path inside the root.
resolved|由 Resolve 得到的完整键和查找信息。|Resolved ID and lookup metadata from Resolve.
searchOption|只扫描本目录或递归扫描所有子目录。|Scan just this directory or include descendants.
searchPattern|文件匹配模式，默认 *.cliff。|Filename pattern, *.cliff by default.
selector|返回可匹配分支名的选择函数。|Selection delegate returning candidate branch names.
set|已按完整键对齐、通过诊断检查的翻译集。|Validated translation set aligned by canonical ID.
targetPath|可选的目标语言 RESX 文件路径。|Optional path to translated RESX.
targetResx|可选的目标语言 RESX XML 正文。|Optional translated RESX XML.
addNew|是否把新发现的键加入已有目录。|Add newly discovered IDs to the catalog.
added|此次合并新增的记录数。|Number of added records.
baseName|不含语言后缀和扩展名的文件基本名。|Filename stem without culture or extension.
bidiIsolation|在插入反向书写的内容时启用双向隔离。|Use bidirectional isolation for substituted text.
className|生成的 C# 类型名称。|Generated C# type name.
cultures|此家族已包含的目标区域列表。|Target cultures included in this family.
current|SDK 当前规范版本。|Current format version of this SDK.
disambiguate|旧版输入允许时给冲突名称追加编号。|Add a numeric suffix where allowed for legacy inputs.
fileExtension|该适配器惯用的文件扩展名。|Usual file extension for this adapter.
formatName|转换器的格式标识。|Format identifier of the converter.
functions icuFunctions|当前格式化引擎可以调用的扩展函数注册表。|Registry of functions available to the formatting engine.
generateConstants|生成用于引用资源键的常量。|Emit constants for resource IDs.
hasConflicts|是否存在尚未解决的合并冲突。|Whether merge conflicts remain.
hasErrors|诊断中是否有阻止使用结果的错误。|Whether the findings include a blocking error.
icuArguments|执行消息校验时提供的参数值映射。|Argument map used by message checks.
includeComments|导出资源时是否附带原始元数据说明。|Include metadata in export comments.
includeMetadata|目标格式支持时附带语境、状态等信息。|Include context and state when supported.
indented|是否给 JSON 正文添加缩进。|Indent the generated JSON.
isSupported|当前 SDK 是否支持此主次版本组合。|Whether this release accepts the version pair.
keepMissing|保留新提取结果中没有出现的旧记录。|Retain existing records absent from a fresh extraction.
kept|未被此次合并改动的记录数量。|Records preserved unchanged during this merge.
nested|是否按组层级嵌套生成的代码。|Nest generated code by section hierarchy.
outputDirectory|生成 RESX 使用的独立输出目录。|Dedicated output directory for generated RESX.
overwriteReviewed|是否允许覆盖已审校内容，常规导入应保持关闭。|Allow replacing reviewed text. Keep off for normal imports.
parseComments|是否从 RESX 注释中提取支持的元数据。|Read supported metadata from RESX comments.
preserveDeclaredVersion|保留原文件首行版本，避免隐式升级。|Keep the declared version to avoid implicit upgrades.
reject|遇到重复名称时拒绝导入。|Reject imports with colliding names.
removeStaleFiles|清除输出目录中过期的生成文件，仅用于专用生成目录。|Remove stale outputs. Enable only for a dedicated generated directory.
sources|待处理的 MSBuild 资源项目项。|MSBuild resource items to convert.
statuses|限定需要匹配的一个或多个工作流状态。|Workflow stages to include in the query.
supportedDiagnostics|分析器可能报告的诊断描述集合。|Descriptors the analyzer can report.
total|全部工作流状态的条目合计。|Total records across all stages.
units|按完整键对齐的翻译单元。|Translation units aligned by canonical ID.
unknownKey|编译器发现资源键不存在时使用的诊断描述。|Descriptor for an unresolved resource ID.
updateSource|是否更新既有键对应的原文。|Update source text on existing IDs.
updated|此次合并更新的记录数。|Records updated by this merge.
useTarget|导出译文。关闭后改为导出原文。|Export targets. Disable to export source strings.
valueIsTarget|决定外部格式的单个字符串应读作译文还是原文。|Interpret a single imported string as target or source.
v10 v11 v12|对应规范版本的预定义值。|Predefined value for this format version.
CliffVersion.TryParse.version|解析成功时写出的版本。|Parsed version on success.
CliffVersion.Parse.text CliffVersion.TryParse.text|只有主次版本的文本，不含 CLIFF 前缀。|Major.minor text without the CLIFF prefix.
CliffString.Quote.value|尚未转义的原始字符串。|Unescaped source string.
TryUnescape.value|成功时写出的解码文本。|Decoded string on success.
Unescape.text TryUnescape.text|去掉外层引号但保留转义序列的文本。|String payload with escapes and no enclosing delimiters.
Invoke.value|交给 ICU 函数处理的原始参数值。|Original argument supplied to the ICU function.
Initialize.context|由 Roslyn 编译器提供的注册上下文。|Registration context supplied by the Roslyn compiler.
CatalogGenerationOptions.namespace|生成的 C# 代码要声明的命名空间。|Namespace for the generated C# declarations.
ResxFile.content GeneratedFile.content|可写入目标文件的完整文本。|Complete text ready to write.
ResxExportOptions.role|决定生成中性、区域性或两份资源。|Emit neutral, localized or both resources.
`;

export const codes = `
AmbiguousKey|多个完整键匹配同一短键。|Multiple full IDs match one short ID.
DuplicateCanonicalId DuplicateEntry DuplicateEntryId|同一完整键或当前范围要求唯一的名称重复。|An ID repeats in a scope requiring uniqueness.
DuplicateField|同一作用域重复声明字段。|Repeated field in one scope.
DuplicateGroup|同一路径的组重复。|Repeated section path.
FallbackUsed|使用了备用语言。|A fallback locale was selected.
FormatError|消息渲染失败。|Message rendering failed.
FormatUnsupported|渲染器不支持该消息模式。|Unsupported pattern for this renderer.
GlossaryMerge|术语合并存在问题。|Terminology merge problem.
IcuBraceBalance|消息模式的花括号不配对。|Unbalanced braces in a message.
IcuMalformed|消息不符合指定语法。|Malformed message pattern.
InvalidEntryId InvalidName|标识符不满足字符或路径规则。|Identifier violates name or path rules.
InvalidInteger|字段不是有效整数。|Invalid integer value.
InvalidLanguage|语言标签形状错误。|Invalid language tag.
InvalidString|字符串引号或转义有误。|Invalid quoting or escaping.
InvalidTag|标签不在允许的词表中。|Tag outside the permitted vocabulary.
LayoutMismatch|文件路径与头部声明不符。|Path and header disagree.
LimitExceeded|超出配置的输入预算。|Configured input limit exceeded.
MergeAdded|合并时新增了记录。|Merge added a record.
MergeConflict|同键改动需要审校。|Conflicting changes need review.
MergeUpdated|合并更新了已有记录。|Merge updated a record.
MissingKey|查找未命中。|Lookup failed to find the ID.
RequiredField|缺少必填声明。|Required field missing.
SourceFallback|用原文作为回退。|Source text used as fallback.
StatusConsistency|译文与状态不一致。|Inconsistent state and translation.
Syntax|输入无法按文件语法读取。|Input does not follow the file grammar.
TargetRequired|该状态需要提供译文。|This stage requires a target.
TranslationSet|同一翻译集的资源不一致。|Inconsistent resources in a locale set.
UnknownField|字段未在该作用域定义。|Field not defined in this scope.
UnsupportedFeature|此转换不支持某项特性。|Feature unsupported by the conversion.
UnsupportedVersion|文件版本超出读取器支持范围。|Unsupported format version.
Width WidthExceeded|译文超过可用显示宽度。|Translation exceeds the width budget.
CliffDiagnosticCodes.Style|名称不符合推荐样式。|Name outside the recommended style.
CliffDiagnosticCodes.invalidTag|枚举成员不合法。|Invalid vocabulary member.
CliffSeverity.Error|必须处理的错误。|Blocking error.
CliffSeverity.Info|补充说明，无需中止。|Additional information.
Warning|需要复核的警告。|Warning to review.
Any|不限定译文是否存在。|Any target presence.
Present|仅返回提供译文的记录。|Records with a target.
CliffTargetPresence.Missing|只返回没有译文的记录。|Records without targets.
Both|输出中性和目标语言资源。|Generate neutral and target resources.
Neutral|只生成中性资源。|Generate only neutral resources.
ResxExportRole.Target|只生成目标语言资源。|Generate only localized resources.
CliffMissingBehavior.Source|回退到原文。|Fall back to source text.
CliffMissingBehavior.Key|显示请求的键。|Display the requested key.
Empty|缺键时返回空串。|Return an empty string on misses.
Throw|缺键时抛出异常。|Throw on misses.
Expression|表达式渲染后的片段。|Rendered expression.
Literal|无需替换的字面文本。|Literal text without substitution.
Markup|富文本结构标记。|Structural markup.
Initial|尚未完成翻译的条目数。|Entries at the initial stage.
Translated|已翻译但待审校的数量。|Translated entries awaiting review.
Reviewed|已通过审校的数量。|Number of reviewed entries.
Final|已定稿的数量。|Number of finalized entries.
MessageFormat1|按 MF1 消息语法解释。|Interpret using MF1 rules.
MessageFormat2|按 MF2 消息语法解释。|Interpret using MF2 rules.
Plain|保留字面文本及花括号。|Preserve literal text including braces.
CliffVariant.Standard|普通翻译文档。|Standard message document.
CliffVariant.Glossary|术语资源文件。|Terminology document.
ResourceKeyStyle.EntryId ResxKeyStyle.EntryId|只保留局部名称，注意重复。|Keep local names only. Check for duplicates.
`;
