export const functions = String.raw`
createI18n|创建独立语言实例，装载初始资源并设置回退、缺键和宽度策略。语言不能为空。主入口默认提供完整的 ICU 支持。只用普通文本和简单占位符时，可改从 /lite 导入。|Create a locale instance, load initial resources and set fallback, missing-key and width policies. A locale is required. The main import supports full ICU. Import from /lite for plain messages and simple placeholders.|const demo = I.createI18n({ locale: "zh-CN", resources: [doc] });↵demo.scope(scope).t.render("resolution")|带作用域、语言切换和目录查询能力的运行时。本例显示“分辨率”。|Runtime with scoped translation, locale switching and catalog queries. The example renders 分辨率.
createT|给自定义运行时绑定命名空间、家族和组。普通应用可以直接使用 scope().t。|Bind a namespace, clan and group to a custom runtime. Applications can also use scope().t.|I.createT(runtime, scope).render("resolution")|可按局部键读取、渲染和检查消息的函数。|Callable translator with lookup, rendering and inspection methods.
createFullIcu|启用完整消息处理器，用于复数、选择和复杂模式。|Enable full message processing for plurals, selectors and complex patterns.|const engine = I.createFullIcu();↵engine.format("Hello, {name}!", "en", { name: "Lin" })|提供分析、渲染和分段渲染的引擎。检查结果的 errors。|Engine with analysis, text and parts formatting. Inspect errors on the result.
createLiteIcu|创建轻量引擎，适用于只需要普通文本和简单替换的环境。复杂模式改用完整引擎。|Create the lightweight engine for text and simple substitutions. Use the full engine for complex patterns.|I.createLiteIcu().format("Hello", "en", {})|与完整引擎共用接口，未支持的语法可通过诊断识别。|Same interface as the full engine, with diagnostics for unsupported patterns.
detectDialect|根据消息中的表达式判断可能的语法。文件有显式声明时以声明为准。|Infer a likely grammar from expressions. Respect explicit declarations when present.|I.detectDialect("Hello, {name}!")|plain、mf1 或 mf2。检测不等于校验。|plain, mf1 or mf2. Detection alone does not validate the pattern.
argumentNames|按指定消息方言提取要提供的变量名，便于比较原文和译文。|Extract argument names for comparing a source pattern with its translation.|I.argumentNames("Hello, {name}!", "mf1")|参数名数组，本例包含 name。|Array of argument names, including name here.
analyzePlain|收集消息方言、变量和已有错误，不执行本地化格式化。|Collect dialect, arguments and supplied errors without rendering localized text.|I.analyzePlain("Hello, {name}", "mf1").arguments|含 dialect、arguments 和 errors 的分析结果。|Analysis with dialect, arguments and errors.
assertScope|在建立局部查询函数前检查项目、家族和可选组的形状。|Validate namespace, clan and optional group before creating a scoped translator.|I.assertScope(scope);|无返回值。无效作用域抛出异常。|No return value. Rejects an invalid scope.
assertCatalogParts|在索引资源前检查构成完整键的各段，避免把非法部分拼入键中。|Validate ID components before indexing an incoming catalog record.|I.assertCatalogParts({ ...scope, id: "resolution" });|通过时返回 void，非法片段触发作用域错误。|Returns void on success. Invalid components raise a scope error.
joinCanonical|将运行时已确定的四个名称拼成可持久化的查询键。|Join resolved runtime components into a persistent lookup key.|I.joinCanonical("demo", "settings", "video", "resolution")|点分完整键字符串，本例与 key 相同。|Fully qualified dotted key, equal to key in the setup.
resolveEntryId|结合目录中的已知前缀、别名和作用域解析短键，严格模式拒绝歧义。|Resolve a short ID using catalog prefixes, aliases and scope. Strict mode rejects ambiguity.|I.resolveEntryId("resolution", scope, catalog, true)|完整路径、是否存在以及可用的候选信息。|Qualified path with existence and candidate information.
statusOf|读取条目的当前工作流状态，适合生成按状态分组的列表。|Determine the workflow state of a record for grouping entries.|I.statusOf(entry)|有效标签。缺失或非法时返回 initial。|Valid tag, falling back to initial for unknown or missing values.
statusOrder|为审校界面取得工作流中的显示顺序。|Get display order for a review UI.|I.statusOrder().join(" → ")|按 initial 到 final 排列的只读数组。|Read-only sequence from initial through final.
nextStatuses|根据当前状态查找允许的后续状态，供操作菜单使用。|List transitions available from the current review state.|I.nextStatuses("translated")|只读状态列表。调用本身不会改变条目。|Read-only list. Does not mutate the entry.
canTransitionStatus|在提交状态变更前核对迁移表，避免无意越级。|Consult the transition table before changing review stage.|I.canTransitionStatus("translated", "reviewed")|允许这次状态迁移时为 true。|True when the proposed transition is allowed.
reconcileEntryStatus|编辑后比较原文、译文和上一次状态，返回建议状态。调用方确认后写回条目。|Compare the edited entry with its previous text and reconcile its state.|const previous = { source: entry.source, target: entry.target };↵entry.target = "屏幕分辨率";↵entry.status = I.reconcileEntryStatus(entry, previous);|协调后的标签。修改已审译文时检查是否需要重新审校。|Reconciled tag. Recheck review requirements after changing approved text.
I18nProvider|在 React 组件树中提供共享运行时，使用方必须位于提供者之下。|Provide the runtime to descendants in a React tree. Place consumers under this provider.|const root = <R.I18nProvider i18n={app}><App /></R.I18nProvider>;|包含子组件的上下文元素。|Context element containing its children.
useI18n|在 React 组件或自定义 Hook 内取得最近的提供者实例。|Read the nearest provider from a React component or custom hook.|function Language() { return R.useI18n().getLocale(); }|共享的 I18n 实例，缺少提供者时会报错。|Shared I18n instance. A missing provider raises an error.
useTranslation|在 React 中绑定局部查询范围并订阅语言变化。|Bind scoped translation in React and subscribe to changes.|function Label() {↵  const { t } = R.useTranslation(scope);↵  return t.render("resolution");↵}|含 t 和 i18n 的对象，切换语言后可重新渲染。|Object containing t and i18n for rendering on locale changes.
`;

export const models = String.raw`
I18n|面向应用的运行时接口。多个组件可以共享同一目录和语言状态。|Application API sharing a catalog and active locale across components.|const instance: I.I18n = app;↵instance.getLocale()
I18nOptions|配置资源、语言链、诊断回调及渲染策略。缺键默认返回键，宽度默认警告。|Configure resources, fallback chain, diagnostics and rendering. Missing keys default to the ID and overflow to a warning.|const options: I.I18nOptions = { locale: "zh-CN", missing: "throw", resources: [doc] };↵I.createI18n(options)
I18nRuntime|消息构建器要求的底层接口。集成自定义引擎时提供目录、查找和格式化实现。|Low-level builder contract. Custom engines provide catalog, resolution and formatting operations.|function label(engine: I.I18nRuntime) { return I.createT(engine, scope).render("resolution"); }
I18nDiagnostic|描述一次运行时查找、回退或格式化问题，用代码和键定位。|Structured lookup, fallback or formatting event. Locate it by code and key.|const events: readonly I.I18nDiagnostic[] = app.diagnostics();
DiagnosticSeverity|选择日志等级，将可恢复的提示与渲染错误分开。|Log level distinguishing informational events from rendering errors.|const severity: I.DiagnosticSeverity = "warning";
CliffResource|运行时接受的三种输入，分别适用于网络文本、文件字节和已解析模型。|Runtime input for fetched text, file bytes or an already parsed model.|const source: I.CliffResource = doc;↵I.createI18n({ locale: "zh-CN", resources: [source] })
Catalog|直接管理多语言记录的索引。向同一语言重复添加同一个键会冲突。|Index records by locale. Adding a duplicate key in one locale creates a conflict.|const store = new I.Catalog({ defaultGroup: "video" });↵store.addDocument(doc);|初始为空的目录实例。|Initially empty catalog instance.
CatalogOptions|配置短键的默认分组和旧键别名。|Set a default section for short IDs and aliases for legacy keys.|const opts: I.CatalogOptions = { defaultGroup: "video" };↵new I.Catalog(opts)
AddOptions|控制单次资源导入时的来源路径、读取容错和校验。|Configure source path, tolerated syntax and validation for one import.|const opts: I.AddOptions = { sourcePath: path, validate: true };↵fresh().add(text, opts)
AddResult|检查导入后实际加入的文档，以及需要展示的错误或修复。|Inspect documents added by an import and findings to show the reviewer.|const result: I.AddResult = fresh().add(text);↵console.table(result.issues);
EntryIdCatalogContext|解析短键所需的最小目录接口，可由独立索引提供。|Minimal catalog lookup contract for resolving short IDs against a custom index.|const context: I.EntryIdCatalogContext = catalog;↵I.resolveEntryId("resolution", scope, context)
EntryIdInput|可传字符串或结构化路径。在多个分组重用短键时明确给出组。|String or structured identifier. Include the group when local names repeat.|const id: I.EntryIdInput = { ...scope, id: "resolution" };
EntryIdOf|为泛型调用点保留已知键的补全，同时支持动态字符串。|Preserve known-key completions in generic code while accepting dynamic strings.|const id: I.EntryIdOf<"resolution"> = "resolution";
ResolvedEntryId|分解后的完整路径和实际匹配信息。拼出完整键后仍应检查 exists。|Resolved path and actual match information. Check exists even when the path is complete.|const match: I.ResolvedEntryId = app.resolve("resolution", scope);↵console.log(match.exists);
EntryQuery|组合目录范围、语言、状态和译文存在性条件，供审校列表使用。|Combine catalog, locale, workflow and target-presence filters for a review list.|const query: I.EntryQuery = { ...scope, target: "present" };↵app.query(query)
TranslationScope|局部翻译键所属的命名空间和家族，可进一步限定到组。|Namespace and clan for relative lookups with an optional section.|const where: I.TranslationScope = scope;↵app.scope(where)
ScopedI18n|把查询函数和生成它的作用域一起传给界面组件。|Pass a translator together with its bound scope to a component.|const section: I.ScopedI18n = app.scope(scope);↵section.t.has("resolution")
TFunction|局部翻译函数。仅传键可继续链式操作，传参数对象则直接渲染。|Scoped callable. Pass just a key to build a message or include parameters to render immediately.|const translate: I.TFunction = app.scope(scope).t;↵translate("resolution", {})
MessageBuilder|链式构造或渲染单条消息。新草稿在提交前必须有原文和类型。|Build or render one message. A new draft needs source and type before commit.|const builder: I.MessageBuilder = t("resolution");↵builder.render()
MessageBuilderImpl|使用底层运行时实现链式调用，通常从作用域的 t 函数获得。|Concrete fluent builder backed by a runtime, usually obtained from a scoped t function.|new I.MessageBuilderImpl(runtime, scope, "resolution").render()|绑定指定键与作用域的构建器。|Builder bound to the supplied scope and key.
MessageState|用布尔类型跟踪草稿是否已经提供原文与类型，限制不完整草稿的操作。|Track source and role availability so incomplete drafts cannot use gated methods.|type Ready = I.MessageState & { source: true; type: true };
RenderMethod|依据草稿状态决定文本渲染是否可调用。原文已给但类型未定时禁止调用。|Conditional text renderer unavailable when a new source lacks a role.|const render: I.RenderMethod<{ source: false; type: false }> = p => t.render("resolution", p);↵render({})|替换参数后得到的完整字符串。|Complete string after substituting parameters.
RenderPartsMethod|根据构建状态提供按片段渲染的方法，适合保留标记的界面。|State-dependent renderer producing individual message parts for rich UI.|const render: I.RenderPartsMethod<{ source: false; type: false }> = p => t.renderToParts("resolution", p);↵render({})|按显示顺序排列的 MessagePart 数组，区分字面量、表达式和标记。|Ordered MessagePart array separating literals, expressions and markup.
MessageMetadata|显示选中消息的语言、用途、审核状态和生效语境。|Inspectable locale, role, review state and effective context for a selected message.|const meta: I.MessageMetadata = t("resolution").meta();↵console.log(meta.context);
MessageRecord|把完整键和生效值关联到原始文档节点，便于从查询结果返回编辑位置。|Links a resolved key and effective fields to original nodes for editing.|const rows: I.MessageRecord[] = app.query(scope);↵console.log(rows[0].entry.id);
TranslatedDraft|尚未合入目录的翻译字段。提交前确认原文、用途和状态。|Staged translation fields. Check source, role and status before committing.|const draft: I.TranslatedDraft = { source: "Back", type: "label", status: "initial" };
CommitOptions|决定是否可覆盖现有记录以及是否在提交时执行校验。|Choose whether to overwrite an existing record and validate on commit.|const save: I.CommitOptions = { overwrite: false, validate: true };↵t("back").source("Back").type("label").commit(save)
FileOptions|选择语言子目录或平铺文件名，影响下游写入路径。|Choose locale folders or flat names for downstream file writes.|const options: I.FileOptions = { layout: "flat" };↵app.files(options)
CliffFile|单个输出资源的推荐路径、序列化内容和对应模型。由调用方落盘。|Suggested path, serialized content and model of a file. The caller writes it to disk.|const files: I.CliffFile[] = app.files();↵console.log(files[0].filePath);
StatusContext|状态协调前保存上一次原文、译文和显式选择。|Previous text and explicit choice used when reconciling status.|const previous: I.StatusContext = { target: entry.target };↵I.reconcileEntryStatus(entry, previous)
StatusCounts|按四个工作流阶段聚合的条目数。用于进度显示。|Per-stage entry totals for progress reporting.|const counts: I.StatusCounts = app.statusCounts();↵console.log(counts.translated);
STATUS_ORDER|按工作流顺序列出状态，适合表头排序。|Ordered stages for sorting review columns.|console.log(I.STATUS_ORDER[0])
STATUS_TRANSITIONS|以当前状态查找可以切换到的状态集合。|Map each current stage to its allowed next states.|console.log(I.STATUS_TRANSITIONS.translated)
MissingBehavior|配置缺键时返回原文、键、空文本或抛错。|Choose source, key, empty string or an exception for a missing ID.|const missing: I.MissingBehavior = "throw";↵I.createI18n({ locale: "zh-CN", missing })
WidthPolicy|控制超宽时忽略、记录警告或抛错。|Ignore width overflow, log a warning or throw.|const policy: I.WidthPolicy = "warn";↵I.createI18n({ locale: "zh-CN", enforceMaxWidth: policy })
Params|占位符名到运行时参数的映射。保留数字的数值类型。|Named substitutions. Keep numbers numeric for plural rules.|const params: I.Params = { name: "Lin" };↵app.format("Hello, {name}", params)
IcuDialect|指定按普通文本、MF1 或 MF2 处理某条消息。|Choose plain text, MF1 or MF2 for one message.|const dialect: I.IcuDialect = "mf1";↵I.argumentNames("{name}", dialect)
IcuRuntime|消息引擎的可替换接口，支持静态分析和两种渲染方式。|Replaceable engine contract for analysis and two rendering modes.|const engine: I.IcuRuntime = I.createFullIcu();↵engine.analyze("Hi, {name}")
IcuAnalysis|渲染前检查推测的语法、变量和发现的问题。|Inspect inferred dialect, arguments and errors before rendering.|const report: I.IcuAnalysis = icu.analyze("Hi, {name}");↵console.log(report.arguments);
IcuFormatOptions|为该次渲染指定方言、币种或时区，不改变目录语言。|Per-render grammar, currency or time zone without changing the catalog locale.|const opts: I.IcuFormatOptions = { dialect: "mf1" };↵icu.format("{name}", "en", values, opts)
IcuFormatResult|同时返回显示文本和渲染错误。发布前检查 errors。|Rendered text alongside formatting errors. Inspect errors before delivery.|const out: I.IcuFormatResult = icu.format("{name}", "en", values);↵console.log(out.text);
IcuPartsResult|保留表达式或标记边界以及本次渲染错误。|Parts preserving expression or markup boundaries alongside formatting errors.|const out: I.IcuPartsResult = icu.formatToParts("{name}", "en", values);↵console.log(out.parts);
IcuError|记录消息错误类型、说明和可用的源片段。|Message error kind, explanation and optional offending fragment.|const errors: I.IcuError[] = icu.analyze("{name}").errors;
MessagePart|按 type 区分字面文本、参数结果和标记。渲染富文本时保留顺序。|Discriminated literal, expression or markup segment. Preserve order when rendering rich text.|const parts: I.MessagePart[] = app.formatToParts("Hello, {name}", values);↵parts.map(p => p.type)
I18nProviderProps|将共享实例和需要翻译的组件树交给提供者。|Supply an instance and child subtree to the React provider.|const props: R.I18nProviderProps = { i18n: app, children: "Demo" };
UseTranslationResult|组件同时取得局部翻译函数和全局语言控制实例。|A scoped translator together with the instance controlling locale changes.|function useVideo(): R.UseTranslationResult { return R.useTranslation(scope); }
`;

export const actions = String.raw`
getLocale|读取当前界面所选的语言。|Read the active UI locale.|app.getLocale()|语言标签，如 zh-CN。|Locale tag such as zh-CN.
setLocale|切换界面语言。新值与当前值不同时通知订阅者。|Change locale and notify subscribers when it changes.|app.setLocale("en-US");|无返回值。空标签会抛错。|Void. Empty locale tags throw.
changeLanguage|使用与 setLocale 相同的规则切换语言。|Switch languages with the same checks as setLocale.|app.changeLanguage("en-US");|无返回值，更新当前实例。|Void. Updates this instance.
getVersion|读取实例变更计数，供外部状态订阅使用。|Read the change counter for external store subscribers.|app.getVersion()|数字快照，通知发生时递增。|Numeric snapshot incremented on notifications.
subscribe|监听资源或语言的变更。在组件销毁时注销监听。|Listen for catalog or locale changes. Unsubscribe on unmount.|const stop = app.subscribe(() => console.log(app.getLocale()));↵app.setLocale("en-US");↵stop();|调用后移除监听的函数。|Function that removes the listener.
scope|绑定项目、家族和可选组，减少重复的完整键前缀。|Bind namespace, clan and optional group for relative lookups.|app.scope(scope).t.render("resolution")|含 t 和 scope 的局部查询对象。|Scoped object with t and scope.
add|读取并校验资源，再索引到对应语言。避免重复加载同一文件。|Read, check and index a resource in its target locale. Avoid duplicate imports.|fresh().add(text, { sourcePath: path })|加入的文档、诊断及修复列表。|Added documents, diagnostics and repairs.
I18n.addDocument|跳过文本解析，将已有模型作为新资源加入。|Add an existing model without parsing text again.|fresh().addDocument(doc)|装载记录，包含 documents、issues、corrections。|Load result with documents, issues and corrections.
Catalog.addDocument|把模型中的每个条目写入语言索引。重复键会触发冲突。|Index model entries by locale. Duplicate keys cause conflicts.|new I.Catalog().addDocument(doc)|本次加入的消息记录数组。|Array of inserted records.
Catalog.addDraft|按完整身份向目录添加草稿。提交前提供语言对和必要元数据。|Insert a draft by full identity including both languages and required metadata.|catalog.addDraft({ ...identity, group: "video", id: "back" }, { source: "Back", type: "label", status: "initial" })|新增键对应的目录记录。|Record for the inserted key.
I18n.has|在指定作用域内判断条目是否存在，无需渲染。|Test whether a scoped key exists without rendering.|app.has("resolution", scope)|查找到键时为 true。|True on a match.
resolve|应用作用域、别名和严格匹配策略解释传入键。|Resolve a key under scope, aliases and strict matching rules.|app.resolve("resolution", scope)|包含 canonical 和 exists 的解析结果，歧义可能抛错。|Resolution with canonical and exists. Ambiguity can throw.
entryIds|收集指定范围的完整键，便于比较两次导入。|Collect matching canonical IDs for comparing imports.|app.entryIds(scope)|键字符串数组。|Array of IDs.
query|组合语言、状态、分组和译文存在性条件。|Combine locale, state, group and target-presence filters.|app.query({ ...scope, target: "present" })|匹配全部条件的消息记录。|Records matching all filters.
untranslated|在选定范围内查找尚待翻译的消息。|Find pending translations within a scope.|app.untranslated(scope)|待处理的记录数组，全部完成时为空。|Array of pending records, empty when complete.
byStatus|仅列出指定工作流阶段的消息。|Select messages in one workflow stage.|app.byStatus("translated", scope)|处于该阶段的记录数组。|Array of records at this stage.
statusCounts|统计选定范围的翻译进度。|Count entries per stage in the selected scope.|app.statusCounts(scope)|按四个状态分组的计数对象。|Counts keyed by the four stages.
namespaces|列出已装入资源的项目范围。|List loaded project prefixes.|app.namespaces()|命名空间数组。|Namespace array.
clans|枚举指定项目或全部项目的家族。|List families for one or all projects.|app.clans("demo")|家族名称数组。|Array of clan names.
groups|查找范围内已有的分组路径。|List known section paths in scope.|app.groups({ namespace: "demo" })|完整组路径数组。|Array of section paths.
locales|查看实际已装入的资源语言。|List locales actually loaded from resources.|app.locales()|语言标签数组。|Array of locale tags.
files|为每份资源生成建议路径、文本和模型，适合批量写出。|Prepare a path, text and model for each catalog for batch output.|app.files({ layout: "folder" }).map(file => file.filePath)|文件描述数组，不写磁盘。|File descriptors without disk writes.
toCliff|序列化目录中的单份文档。多份文档请改用 files。|Serialize a single catalog document. Use files for multiple documents.|app.toCliff()|CLIFF 文本，空目录返回空串，多份文档时抛错。|CLIFF text. Empty for no files, throws for multiple documents.
I18n.validate|重新检查目录中的资源，适用于修改后的交付检查。|Recheck loaded resources after edits.|app.validate()|诊断数组。检查非建议类错误。|Diagnostic array. Check for non-advisory issues.
diagnostics|获取实例保留的查找和渲染事件。|Read retained lookup and rendering events.|app.diagnostics().map(d => d.code)|只读运行时诊断列表。|Read-only runtime diagnostics.
clearDiagnostics|清空诊断历史，开始新一轮观测。|Clear history before a new observation run.|app.clearDiagnostics();|无返回值，不删除语言资源。|Void. Leaves resources loaded.
format|直接解释一条消息并应用参数，不需要查找条目键。|Render a raw pattern with substitutions without an ID lookup.|app.format("Hello, {name}!", values, { locale: "en-US" })|渲染后的字符串。|Rendered string.
formatToParts|按表达式边界渲染一条消息，用于自定义富文本处理。|Render a pattern into segments for custom rich text.|app.formatToParts("Hello, {name}!", values, { locale: "en-US" })|按显示顺序排列的片段数组。|Segments in display order.
IcuRuntime.format|用给定语言解释消息及变量，检查引擎返回的错误。|Format a message for an explicit locale and inspect engine errors.|icu.format("Hello, {name}!", "en", values, { dialect: "mf1" })|包含 text 和 errors 的结果对象。|Result with text and errors.
IcuRuntime.formatToParts|使用引擎保留字面文本、表达式和标记的边界。|Preserve literal, expression and markup boundaries with the selected engine.|icu.formatToParts("Hello, {name}!", "en", values)|含 parts 和 errors 的结果对象。|Result with parts and errors.
analyze|在执行替换前检查模式和所需的参数。|Analyze a pattern before substitution.|icu.analyze("Hello, {name}!")|方言、参数名称和消息错误。|Dialect, argument names and errors.
hasCanonical|测试完整键是否已建立索引，不尝试补全。|Check an exact canonical key without expansion.|catalog.hasCanonical(key)|命中为 true。|True on a match.
recordForCanonical|取得完整键对应的单条记录。需要指定语言时用 record。|Look up one record by full ID. Use record for a particular locale.|catalog.recordForCanonical(key)|记录或 undefined。|Record or undefined.
recordsForCanonical|并排查看同一键的各语言记录。|Compare all locale records for a single ID.|catalog.recordsForCanonical(key)|只读记录列表，缺键时为空。|Read-only records, empty when missing.
suffixMatches|按路径后缀寻找短键的完整候选。|Look up full IDs sharing a short key suffix.|catalog.suffixMatches("resolution")|候选键列表。多个结果需要进一步限定。|Candidate IDs. Narrow the scope if multiple match.
record|在特定语言索引中查找一个完整键。|Look up a full ID in one locale index.|catalog.record(key, "zh-CN")|匹配记录或 undefined。|Matching record or undefined.
selectRecord|按候选语言顺序和源语言选择最合适的记录。|Select a record using locale priority and optional source locale.|catalog.selectRecord(key, ["zh-CN"], "en-US")|首个适用记录，无可用记录时为 undefined。|First applicable record or undefined.
localeChain|计算当前语言及备用语言的查找顺序。|Compute a search order for a locale and its fallbacks.|catalog.localeChain("zh-CN", ["zh"], "en-US")|按优先级排列的语言标签数组。|Locale tags in priority order.
allRecords|读取全部已索引记录，不应用审校筛选。|Read all indexed records without review filters.|catalog.allRecords()|所有语言的记录数组。|Records across locales.
inheritedGroup|查询新草稿可从同组取得的类型和语气。|Find group role and tone defaults for a draft.|catalog.inheritedGroup("demo", "settings", "video")|包含 type 和 emotion 的对象，未找到时为 undefined。|Type and tone object, or undefined when absent.
findGroup|根据项目、家族和完整路径获取原始组。|Find an original section by namespace, clan and path.|catalog.findGroup("demo", "settings", "video")|组对象或 undefined。|Section or undefined.
recordFor|查询自定义运行时中某个键和语言的记录。|Find a runtime record for a key and locale.|runtime.recordFor(key, "zh-CN")|匹配记录或 undefined。|Record or undefined.
diagnose|把带有严重程度的问题提交给运行时诊断处理器。|Send a finding with severity to the runtime handler.|runtime.diagnose({ code: "preview", severity: "info", message: "Preview" });|无返回值，可能触发回调。|Void. May invoke a callback.
getSourceLanguage|查看当前运行时用于原文回退的语言。|Read the runtime locale for source fallback.|runtime.getSourceLanguage()|源语言标签。|Source locale tag.
getCatalog|取得运行时使用的底层索引，供自定义构建器读取。|Access the index used by the runtime for a custom builder.|runtime.getCatalog().entryIds()|关联的 Catalog 实例。|Underlying Catalog instance.
TFunction.call|在已绑定的范围内选择条目。继续调用构建器的方法来补充原文、检查元数据或渲染。|Select an entry in the current scope. Use the builder to supply source text, inspect metadata or render the message.|const message = t("resolution");↵message.render()|绑定当前键的 MessageBuilder。调用 render 后得到“分辨率”。|A MessageBuilder for this key. Its render method produces 分辨率.
TFunction.call(entryId,params)|查找条目并立即替换参数。对于没有占位符的消息，传空对象即可直接取到译文。|Resolve an ID and substitute values immediately. Pass an empty object to retrieve text without placeholders.|const label = t("resolution", {});↵console.log(label);|渲染好的字符串，本例为“分辨率”。缺键时遵循当前实例的 missing 策略。|Rendered string, here 分辨率. Missing IDs follow the instance’s missing policy.
TFunction.entryIds|列出已经绑定的局部范围里可查找的键。|List keys available through the bound translator.|t.entryIds()|键数组。|Array of IDs.
TFunction.has|在已绑定的作用域测试局部键。|Probe a local ID in the bound scope.|t.has("resolution")|条目存在时为真。|True if found.
TFunction.entry|访问用于编辑的底层节点。|Find the underlying node for editing.|t.entry("resolution")|原始条目或 undefined。|Original entry or undefined.
TFunction.meta|查看当前语言的生效元数据。|Inspect effective metadata for the current locale.|t.meta("resolution")?.context|元数据或 undefined。|Metadata or undefined.
TFunction.render|查询键并应用参数，适合直接显示。|Resolve an ID and apply parameters for display.|t.render("resolution")|最终文本或按缺键策略处理。|Rendered text subject to missing-key policy.
TFunction.renderToParts|保留占位符片段，便于分别绘制样式。|Preserve placeholders as segments for styling.|t.renderToParts("resolution")|有序消息片段。|Ordered message parts.
render|用当前键、语言和暂存参数渲染。|Render the selected key with the chosen locale and pending parameters.|t("resolution").render()|供显示的字符串。|Display string.
renderToParts|把当前键渲染为可分开处理的文本与表达式。|Render the selected key as separable text and expressions.|t("resolution").renderToParts()|片段数组。|Array of parts.
meta|检查构建器当前使用的来源、语境和限制。|Inspect source, guidance and constraints used by the builder.|t("resolution").meta()|生效元数据对象。|Effective metadata.
entry|取出当前键的原始模型，修改后需重新校验。|Retrieve the raw node. Revalidate after edits.|t("resolution").entry()?.source|条目或 undefined。|Entry or undefined.
width|渲染后按显示格计算长度。|Measure the rendered text in display cells.|t("resolution").width()|显示格数。|Cell count.
fits|比较渲染结果和生效的最大宽度。|Compare rendered text to the effective width budget.|t("resolution").fits()|宽度允许时为 true。|True when the result fits.
toString|在字符串转换时执行默认渲染。|Render the message for string conversion.|t("resolution").toString()|当前消息的文本。|Current message text.
commit|将有原文和用途的草稿加入目录，重复键需明确覆盖策略。|Commit a draft with source and role. Decide how to handle duplicates.|t("back").source("Back").type("label").commit({ validate: true })|提交后的构建器，便于继续查询。|Builder after commit for further inspection.
`;
export const setters = String.raw`
source|暂存原文及可选参数，新建条目还要选定类型|Stage source text and optional values. New entries also need a type|"Back"
format|给草稿设置消息方言，原文与译文共用|Select one grammar for source and target|"mf1"
type|指定文案的用途，提交草稿前需确定有效值|Set the text role required before committing|"label"
typeFromGroup|使用当前组的用途，组内没有默认类型时需显式设置|Use the group role, providing one explicitly if missing|
emotion|设置一组语气标签，替换草稿的语气选择|Set the draft tone list|"calm", "polite"
context|补充译者判断场景所需的文字|Describe the situation to the translator|"Back to settings"
maxWidth|按显示格设置界面宽度上限|Set the display cell limit|8
reference|添加原始控件或源码的位置|Attach a UI or source location|"menu.ts:18"
reviewer|记录执行审校的人，状态需单独确认|Record the reviewer separately from workflow status|"Lin"
extension|添加位于当前条目的扩展字段|Add a local extension field|"x-owner", '"menus"'
target|暂存译文和可选的格式化参数|Stage translated text and optional arguments|"返回"
status|指定准备提交的工作流状态|Set the proposed workflow state|"initial"
locale|只对当前消息指定查询语言|Override the locale for this message|"zh-CN"
params|按变量名绑定格式化参数|Bind named formatting arguments|{ name: "Lin" }
count|为复数消息绑定数量参数|Bind the count for plural selection|2
`;
