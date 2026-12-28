export const dotnet = String.raw`
Cliff|读写文件以及校验单份文档和项目的静态入口。读取后先检查诊断，再提交改动。|Static entry point for file IO and checks on a single resource or project. Review diagnostics before saving.|var issues = Cliff.Validate(text);↵if (!issues.HasErrors()) Console.WriteLine(Cliff.Serialize(Cliff.Parse(text)));
Cliff.Load|从文件路径读取并解析一份资源，调用方处理文件访问异常。|Read and parse a resource from a path. Handle file access failures at the call site.|var loaded = Cliff.Load(path, new CliffParseOptions { MaxEntries = 500 });|携带来源路径的文档，语法问题会抛出 CliffFormatException。|Document with its source path. Invalid syntax raises CliffFormatException.
Cliff.Parse|从内存读取完整文件，保留声明的版本和作者顺序，语义约束另用 Validate 检查。|Read a complete file from memory, preserving version and author order. Check semantics with Validate.|var loaded = Cliff.Parse(text);↵Console.WriteLine(loaded.Header.Clan);|可编辑的文档。格式异常提供行号和输入片段。|Editable document. Format exceptions include source locations and input fragments.
Cliff.ParseTolerant|启用所选版本允许的有限修复。把变更记录交给审校者。|Allow only the repairs supported for this version. Submit the changes for review.|var repaired = Cliff.ParseTolerant(text);↵foreach (var fix in repaired.Repairs) Console.WriteLine(fix.Message);|文档的 Repairs 记录改动。无法修复的错误仍会抛出。|Document with changes under Repairs. Unrecoverable errors still throw.
Cliff.Serialize|输出规范文本，保留内容和记录顺序。原始空白和注释可能丢失。|Emit canonical text in record order. Whitespace and comments may be discarded.|var output = Cliff.Serialize(doc, new CliffSerializeOptions { PreserveDeclaredVersion = true });|完整文件字符串，不写入磁盘。|Entire file as a string without disk writes.
Cliff.Validate|复查内存中的文档，检查必填字段、标签和状态。适合在编辑后、写回磁盘前调用。|Recheck required fields, vocabulary and state on an in-memory model. Use this after edits and before saving.|var issues = Cliff.Validate(doc, new CliffValidateOptions { CheckWidth = true });↵Console.WriteLine(issues.HasErrors());|只读诊断列表。使用 HasErrors 区分警告与错误。|Read-only diagnostics. Use HasErrors to distinguish warnings from errors.
Cliff.Validate(text,options)|先按严格模式读取完整文本，再校验得到的文档。文件语法有误时会在校验前抛出 CliffFormatException。|Parse the entire string strictly before validating its contents. Invalid syntax raises CliffFormatException before validation starts.|try {↵    var issues = Cliff.Validate(text, new CliffValidateOptions { CheckWidth = true });↵    Console.WriteLine(issues.HasErrors());↵} catch (CliffFormatException ex) {↵    Console.WriteLine(ex.Line);↵}|只读诊断列表，按文档顺序报告语义问题。空列表表示本次检查未发现问题。|Read-only list of semantic diagnostics in document order. An empty list means no findings.
Cliff.ValidateProject|检查项目内各份文档以及跨文件约束，避免逐个通过却无法一起交付。|Check individual documents and project-wide constraints before shipping resources together.|var issues = Cliff.ValidateProject(new[] { doc });|汇总的诊断列表，需按文件和代码复查。|Combined diagnostics to review by file and code.
Cliff.ValidateTranslationSet|先逐份校验文档，再对照同一家族的译本，检查缺键、原文漂移、目标语言重复和占位符差异。|Validate each file, then compare translations in one family for missing keys, source drift, duplicate target languages and differences in placeholders.|var issues = Cliff.ValidateTranslationSet(new[] { doc, otherLocale });↵foreach (var issue in issues) Console.WriteLine(issue.Code);|只读诊断列表，先列单份文档的问题，再列跨语言问题。空列表表示所有启用的检查均通过。|Read-only list of per-file diagnostics followed by cross-locale findings. An empty list means all enabled checks passed.
Cliff.LoadAll|按指定的文件列表读取资源，不主动搜索其他目录。|Read a supplied list of resources without discovering other files.|var docs = Cliff.LoadAll(new[] { path });|只读文档列表，任一读取失败都需处理异常。|Read-only list of documents. Handle errors from any file.
Cliff.LoadDirectory|在指定目录按模式发现文件并加载。默认递归匹配 *.cliff。|Discover and load matching files under a directory. Recursively matches *.cliff by default.|var docs = Cliff.LoadDirectory("Localization", "*.cliff", SearchOption.TopDirectoryOnly);|匹配文件对应的只读文档列表。|Read-only list of documents for matching files.
Cliff.CheckRenderedWidth|用实际渲染结果比较显示格限制，保留覆盖不全与无译文的区别。|Compare rendered branches with the cell limit, distinguishing incomplete coverage from absent translation.|var (state, cells) = Cliff.CheckRenderedWidth(6, new[] { "打开", "打开订单" }, covered: true);|状态和最宽格数的元组。本例为 fail 和 8。|Tuple of status and maximum cells, fail and 8 here.
CliffDocument|一份可编辑的资源，持有声明、模型、来源和修复。修改后重新校验。|Mutable resource with declarations, source and repairs. Revalidate after changes.|CliffDocument copy = Cliff.Parse(text);↵copy.Header.Title = "Display";
CliffDocument.InspectIdentity|按完整路径对组和条目身份做全文件冲突检查。|Check section paths and qualified IDs across the document.|var (complete, conflicts) = doc.InspectIdentity();|扫描是否完整和所有冲突诊断。|Completion flag and conflict diagnostics.
CliffDocument.Resolve|按版本应用祖先和当前作用域的声明，处理追加、替换与清除。|Apply ancestor and local declarations with version-specific append, replace and clear rules.|var values = doc.Resolve(group, entry);↵Console.WriteLine(values.Context);|包含格式、语境、类型、语气与宽度的命名元组。|Named tuple of format, context, type, tone and width.
CliffEntry|单条原文及译文的可变节点。保留局部键和审校进度。|Mutable node for one source and target with local ID and review state.|var item = new CliffEntry { Id = "back", Source = "Back", Status = "initial", Type = "label" };
CliffGroup|用完整路径组织共享元数据与条目。下列 GetEffective 方法只接收当前组和条目。|Group entries and metadata by full path. The GetEffective helpers only receive one group and entry.|var section = new CliffGroup { Path = "video", Type = "label" };
CliffHeader|保存项目、家族、语言对和文件级要求。|Project, clan, locale pair and file-level instructions.|var h = new CliffHeader { Namespace = "demo", Clan = "settings", SourceLanguage = "en-US", TargetLanguage = "zh-CN" };
CliffDiagnostic|表示一个可定位的问题。给程序使用 Code，给审校者显示 Message。|One located finding. Use Code for automation and Message for reviewers.|var item = new CliffDiagnostic(CliffSeverity.Warning, "demo.width", "Check width", 9);
CliffDiagnosticCodes|提供校验器的稳定机器代码，避免对本地化消息文本做字符串判断。|Stable validator codes to match without depending on localized wording.|var layout = Cliff.Validate(doc).Where(x => x.Code == CliffDiagnosticCodes.LayoutMismatch);
CliffDiagnosticExtensions|为诊断序列提供构建放行条件，避免把警告一律视为失败。|Extension methods for checking build readiness without failing on every warning.|bool blocked = Cliff.Validate(text).HasErrors();
HasErrors|检查一批诊断里是否存在错误级别的问题。|Check whether a sequence includes an error-level finding.|bool blocked = Cliff.Validate(doc).HasErrors();|出现 Error 时为真，只有警告时为假。|True for Error, false for warnings alone.
CliffFormatException|文件语法或读取失败的异常。保留来源位置、原始输入和可获得的诊断。|Read or syntax failure with source position, raw input and available diagnostics.|var error = new CliffFormatException("Expected ID", 7, "<>");↵Console.WriteLine(error.Line);
CliffFormatException.CliffFormatException|包装读取失败时的底层异常，补充文件或解析阶段信息。|Wrap the underlying failure with file or parsing context.|var error = new CliffFormatException("Invalid file", new FormatException());|通过 InnerException 可读到底层错误的异常对象。|Exception exposing the original cause in InnerException.
CliffFormatException.CliffFormatException(message)|只有错误消息、没有原始行号时，用此重载报告读取失败。|Report a read failure when only a message is available and the source line is unknown.|var error = new CliffFormatException("Invalid file");↵Console.WriteLine(error.Message);|含指定消息的 CliffFormatException 实例。|CliffFormatException with the supplied message.
CliffCollisionBehavior|选择旧版容错导入遇到同名键时的处理方式。需要手动复核时选择 Reject。|Policy for collisions on tolerant legacy import. Use Reject for manual review.|var opts = new CliffParseOptions { CollisionBehavior = CliffCollisionBehavior.Reject };
CliffLimits|查看默认字节、行数、列表和条目预算。通过 CliffParseOptions 单独收紧。|Default byte, line, list and entry budgets. Tighten them through CliffParseOptions.|Console.WriteLine(CliffLimits.DefaultMaxEntries);
CliffParseOptions|限制读取资源开销并控制解析器纠错策略。处理外部文件时优先明确上限。|Limit reader cost and choose a repair policy. Set explicit budgets for external files.|var limits = new CliffParseOptions { Tolerant = false, MaxEntries = 500 };↵var parsed = Cliff.Parse(text, limits);
CliffSerializeOptions|决定写回时是否维持输入声明的版本。|Choose whether output keeps the declared version.|var options = new CliffSerializeOptions { PreserveDeclaredVersion = true };↵var serialized = Cliff.Serialize(doc, options);
CliffValidateOptions|启用额外的布局、宽度或命名检查。先核对文档是否有来源路径。|Enable layout, width and naming checks. Supply a source path for layout checks.|var checks = new CliffValidateOptions { CheckWidth = true, CheckStyle = true };↵var issues = Cliff.Validate(doc, checks);
CliffRepair|存储一次带位置的语法修复，原始值用于审校时比对。|A repair with original source location and values for review.|var repair = new CliffRepair(7, "tag-quote", "Remove quotes", "\"final\"", "final");
CliffSeverity|给诊断分级，构建通常仅阻断 Error。|Severity for diagnostics. Builds usually block only on Error.|var errors = Cliff.Validate(doc).Where(d => d.Severity == CliffSeverity.Error);
CliffVariant|区分普通界面文件与术语表，决定如何解释内容。|Distinguish ordinary messages from terminology catalogs.|var glossary = new CliffHeader { VariantTag = "glossary" };
CliffGlossaryMerger|把本次新增的术语决策与保存的术语表按键比较。|Compare incoming terminology decisions against existing glossary keys.|var merged = CliffGlossaryMerger.Merge(terms, incomingTerms);
CliffGlossaryMerger.Merge|合并两个术语模型，审校已有冲突后再写回。|Merge two glossary models and review conflicting terms before writing.|var result = CliffGlossaryMerger.Merge(terms, incomingTerms);↵if (!result.HasConflicts) Console.WriteLine(Cliff.Serialize(result.Document));|带候选文档、诊断和冲突标记的结果。|Proposed document, diagnostics and conflict flag.
CliffGlossaryMergeResult|术语合并的候选结果。先检查冲突再采纳文档。|Proposed terminology merge. Check conflicts before accepting the document.|CliffGlossaryMergeResult result = CliffGlossaryMerger.Merge(terms, incomingTerms);
CliffIdentifier|供导入工具独立检查局部名称和裸标签的字符形状。|Lexical checks for local IDs and bare tags in import tools.|Console.WriteLine(CliffIdentifier.IsValidName("resolution"));
IsValidName|检测单个标识符能否用作局部名称。路径要逐段检查。|Check one name segment. Test each part of a dotted path separately.|bool ok = CliffIdentifier.IsValidName("video");|形状合法时为真，不检查键唯一性。|True for a lexical name. Does not check uniqueness.
IsValidTag|检查标签拼写。实际字段是否接受该标签另由词表决定。|Test tag spelling separately from field vocabulary membership.|bool ok = CliffIdentifier.IsValidTag("reviewed");|符合标签词法时为真。|True if the spelling is legal.
CliffPathResolver|在指定的项目目录内解释相对资源路径。|Resolve relative resource paths under a project root.|var absolute = CliffPathResolver.Resolve(Directory.GetCurrentDirectory(), path);
CliffPathResolver.Resolve|组合项目根路径和相对路径，检查路径是否留在允许范围。|Combine a root and relative path while checking containment.|var absolute = CliffPathResolver.Resolve(Directory.GetCurrentDirectory(), "terms/items.cliff");|解析后的文件路径，非法路径会抛错。|Resolved path. Invalid paths throw.
CliffString|处理单个字符串的转义和引号，用于自定义编辑器。|Quote and decode one string for custom editing tools.|var quoted = CliffString.Quote("Save\nAs");
Quote|对文本中的引号、控制符和反斜杠执行编码。|Encode quotes, control characters and backslashes.|var literal = CliffString.Quote("Save\nAs");|带外层引号的 CLIFF 字面量。|CLIFF literal with surrounding quotes.
Unescape|按原分隔符解码引号之间的内容。不要把外层引号一起传入。|Decode only the payload between the supplied delimiters.|var value = CliffString.Unescape(@"Save\nAs", '"');|解码文本。转义无效时抛出 FormatException。|Decoded text. Invalid escapes raise FormatException.
TryUnescape|在编辑输入不完整时尝试解码，调用方按布尔结果处理错误。|Attempt decoding an incomplete editor value without throwing for a malformed escape.|bool ok = CliffString.TryUnescape(@"Save\nAs", '"', out var value, out var error);|成功返回 true 并写出 value，失败时查看 error。|True with value on success. Inspect error on failure.
CliffTranslationSet|按完整键聚合同一内容家族的不同语言，作为生成器输入。|Group locales in a family by canonical key for code generation.|var set = CliffTranslationSet.Create(new[] { doc, otherLocale });
CliffTranslationSet.Create|把已读取的文档对齐到共享翻译单元。|Align loaded documents into shared translation units.|var set = CliffTranslationSet.Create(new[] { doc, otherLocale });↵Console.WriteLine(set.Units.Count);|语言集及诊断，生成代码前先排查错误。|Translation set with diagnostics to check before generation.
CliffTranslationSet.Load|从明确列出的文件创建一份多语言集合。|Build a locale set from an explicit list of files.|var set = CliffTranslationSet.Load(new[] { path });|包含语言、文档、翻译单元和诊断的集合。|Locales, documents, aligned units and diagnostics.
CliffTranslationSet.LoadDirectory|在指定目录发现多语言文件并按键对齐。|Discover and align translations from a directory.|var set = CliffTranslationSet.LoadDirectory("Localization");|匹配的文件构成的语言集。|Translation set built from matching files.
CliffTranslationUnit|一条稳定完整键与它的原文、各语言译文对应关系。|Canonical key paired with its source and targets per locale.|CliffTranslationUnit unit = CliffTranslationSet.Create(new[] { doc }).Units.First();↵Console.WriteLine(unit.CanonicalId);
CliffVersion|规范版本的主次版本值。可比较大小，也可检查是否受 SDK 支持。|Comparable major and minor version with SDK support checks.|var version = new CliffVersion(1, 0);↵Console.WriteLine(version.IsSupported);
CliffVersion.Parse|按主版本和次版本读取版本文本，参数不含 CLIFF 前缀。|Read a major.minor string without the CLIFF prefix.|var spec = CliffVersion.Parse("@VERSION");|受支持的版本对象。无效输入会抛错。|Supported version. Invalid input throws.
CliffVersion.TryParse|检查外部输入的版本文本，适合选择读取器。|Probe a version string when selecting a reader.|bool ok = CliffVersion.TryParse("@VERSION", out var spec);|成功时返回 true 并写出版本。|True and the parsed version on success.
CompareTo|先按主版本再按次版本排序。|Order versions by major and then minor component.|int order = doc.SpecVersion.CompareTo(CliffVersion.V1_0);|负数、零、正数依次表示小于、等于、大于。|Negative, zero or positive for earlier, equal or later.
`;

export const runtime = String.raw`
CliffI18n|管理同一应用实例的语言、资源和格式化策略。通过 Scope 限定某个页面可使用的键。|Manage application locale, resources and formatting. Bind a scope to constrain a screen’s keys.|var runtime = new CliffI18n(new CliffI18nOptions { Locale = "zh-CN" });↵runtime.Add(doc);
CliffI18n.Create|用完整选项建立独立运行时，适合为不同会话隔离语言状态。|Create an isolated runtime with the supplied options for a session.|var runtime = CliffI18n.Create(new CliffI18nOptions { Locale = "zh-CN" });|新实例，包含选项里预装的资源。|New runtime with any preloaded resources.
CliffI18n.Add|把已解析的文档加入当前实例，按语言和完整键建立索引。重复传入同一文档对象会跳过。|Index a parsed document in this instance by locale and ID. Adding the same object again has no effect.|var empty = new CliffI18n(new CliffI18nOptions());↵empty.Add(doc);|无返回值。之后可通过 Documents 检查已经加载的文档。|Void. Inspect Documents to see what was loaded.
CliffI18n.Add(text,tolerant)|从完整的文件文本解析并加载资源。调用参数或实例设置中有一处开启宽容模式就允许修复。|Parse and load a complete file from text. Repairs are enabled if either this call or the instance selects tolerant parsing.|var empty = new CliffI18n(new CliffI18nOptions());↵empty.Add(text, tolerant: false);|无返回值。读取失败时处理 CliffFormatException，成功后可按键查询。|Void. Handle CliffFormatException on a read failure. Keys are available after a successful load.
AddFile|从单一文件装载资源，保留来源路径。|Load one catalog from disk and retain its source path.|var empty = new CliffI18n(new CliffI18nOptions());↵empty.AddFile(path);|无返回值。随后可用 Files 检查。|Void. Inspect Files after loading.
AddDirectory|扫描目录中的翻译文件并逐份加入运行时。|Discover translation files and add each to the runtime.|var empty = new CliffI18n(new CliffI18nOptions());↵empty.AddDirectory("Localization");|无返回值。调用后索引可用。|Void. Updates the index.
ByStatus|限定工作流阶段查找记录，适合生成审校队列。|Select one workflow stage for a review queue.|var pending = app.ByStatus("translated", scope);|符合条件的只读记录列表。|Read-only list of matching records.
Diagnostics|读取当前实例收集的查找、回退及格式化诊断。|Inspect lookup, fallback and formatting events collected by the instance.|var events = app.Diagnostics();|只读事件列表。|Read-only list of events.
CliffI18n.EntryIds|列出指定作用域内的条目键。|List IDs inside one explicit scope.|var keys = app.EntryIds(scope);|只读键列表。|Read-only list of IDs.
Files|生成各份资源的路径、文本与模型描述。|Describe each loaded resource by path, text and model.|var files = app.Files();|文件记录列表，不执行写盘。|File records without any write.
Query|按语言、项目、组、状态或译文存在性组合检索。|Combine locale, namespace, group, stage and target presence in a search.|var rows = app.Query(new CliffEntryQuery { Group = "video" });|匹配的记录列表。|Matching records.
RecordFor|根据已解析的键取得运行时选择的消息记录。|Look up the record selected for a resolved ID.|var row = app.RecordFor(app.Resolve("resolution", scope));|对应的消息记录，未匹配时可为 null。|Message record or null for an unmatched key.
CliffI18n.Resolve|按作用域和别名给短键补全路径。|Resolve a short name against a scope and aliases.|var id = app.Resolve("resolution", scope);|带 CanonicalId、Exists 和歧义信息的结果。|Resolution with CanonicalId, Exists and ambiguity information.
Scope|把实例限定到某个项目、家族和可选分组。|Bind the instance to a namespace, family and optional section.|var video = app.Scope("demo", "settings", "video");|可以用局部键查询的 CliffScope。|CliffScope accepting local IDs.
SetLocale|更新当前查找和格式化使用的语言。|Change the current lookup and formatting locale.|app.SetLocale("zh-CN");|无返回值，后续查找使用新语言。|Void. Subsequent lookups use the selected locale.
StatusCounts|汇总指定范围各阶段的数量。|Summarize workflow counts in a scope.|int total = app.StatusCounts(scope).Total;|状态计数以及总条目数。|Stage counts and total entries.
ToCliff|为所选语言取得 CLIFF 文件文本。多份文件请分别检查 Files。|Get CLIFF text for one locale. Use Files to inspect multiple catalogs separately.|string content = app.ToCliff("zh-CN");|序列化文本。|Serialized resource text.
Untranslated|筛出仍需补译的消息。|Select messages that still need translation.|var todo = app.Untranslated(scope);|只读待译列表。|Read-only list of pending messages.
CliffI18nOptions|构建运行时并配置严格键解析、回退和诊断回调。默认语言 en-US。|Configure strict lookup, fallback and diagnostics. Default locale is en-US.|var opts = new CliffI18nOptions { Locale = "zh-CN", FallbackLocale = "en-US", StrictEntryIds = true };
CliffI18nException|运行时异常的公共基类，可附加原始故障。|Base runtime exception with optional cause.|var error = new CliffI18nException("Missing catalog");
CliffI18nException.CliffI18nException|将底层错误保留为运行时错误的原因。|Preserve the underlying cause of a runtime error.|var error = new CliffI18nException("Cannot load", new IOException());|保留 InnerException 的异常对象。|Exception retaining InnerException.
CliffMissingEntryException|缺键策略为 Throw 时定位未命中的键和语言。|Identify the missing ID and locale under the Throw policy.|var error = new CliffMissingEntryException(key, "zh-CN");
CliffAmbiguousEntryException|报告短键对应的多个完整候选项，请调用方限定范围。|Report competing canonical matches so the caller can narrow the scope.|var error = new CliffAmbiguousEntryException("back", new[] { "demo.settings.video.back", "demo.settings.audio.back" });
CliffI18nDiagnostic|记录一次运行时事件的代码、级别和相关资源身份。|One runtime event with code, severity and associated catalog identity.|var warning = new CliffI18nDiagnostic(CliffSeverity.Warning, "demo.missing", "Not found", key);
CliffI18nDiagnosticCodes|按稳定代码区分缺键、回退、超宽和合并问题。|Stable codes for missing IDs, fallback, overflow and merge issues.|var missing = app.Diagnostics().Where(d => d.Code == CliffI18nDiagnosticCodes.MissingKey);
CliffEntryQuery|对目录记录设置多个同时满足的筛选条件。|Filters to apply together to catalog records.|var filter = new CliffEntryQuery { Group = "video", Target = CliffTargetPresence.Present };↵filter.Statuses.Add("translated");
CliffFile|表示一份已加载的资源文件，包含原模型和可输出的文本。|A loaded resource with its model and serialized text.|CliffFile file = app.Files().First();↵Console.WriteLine(file.Locale);
CliffScope|把通用翻译实例收窄到一组相关消息，支持索引器。|Restrict a runtime to related messages with indexer access.|CliffScope video = app.Scope("demo", "settings", "video");↵Console.WriteLine(video["resolution"].Render());
CliffScope.Entry|取得绑定范围内可编辑的原始条目。|Look up an editable entry in the bound scope.|var node = scope.Entry("resolution");|条目节点，未找到可能为 null。|Entry node or null if unavailable.
CliffScope.EntryIds|列出绑定范围内的键，无需再传作用域。|List IDs within the bound scope.|var keys = scope.EntryIds();|只读键列表。|Read-only list of keys.
Has|测试局部键是否存在，不执行渲染。|Probe a local key without rendering.|bool found = scope.Has("resolution");|命中时为真。|True on a match.
CliffScope.Meta|读取局部键的语言、类型、语境等信息。|Read locale, role and context for a local ID.|var data = scope.Meta("resolution");|消息的生效元数据。|Effective metadata.
CliffScope.Render|查询局部键并替换传入的变量。|Resolve a local key and substitute named arguments.|string label = scope.Render("resolution");|符合回退和缺键策略的显示文本。|Display text subject to fallback and missing-key policy.
this|为一个局部键建立查询，后续可取元数据或渲染。|Select a key for rendering or metadata lookup.|var message = scope["resolution"];|绑定该键的消息构建器。|Message builder bound to this ID.
CliffMessageBuilder|持有当前的键和作用域，既能渲染也能检查宽度。|Bound key and scope for rendering and width checks.|CliffMessageBuilder selected = scope["resolution"];↵Console.WriteLine(selected.Fits());
CliffMessageBuilder.Entry|在当前语言和回退链中找到原始节点。|Locate the underlying entry using the current locale and fallback chain.|var node = msg.Entry();|原始条目，未找到时可能为 null。|Original entry or null when unavailable.
CliffMessageBuilder.Resolve|补全当前消息键并检查身份。|Qualify the current key and inspect its identity.|var id = msg.Resolve();|带有完整键和候选项的解析结果。|Resolution with canonical ID and candidates.
CliffMessageBuilder.Meta|查看该消息渲染时采用的用途和限制。|Inspect role and constraints used for this message.|var info = msg.Meta();|生效元数据。|Effective metadata.
CliffMessageBuilder.Render|渲染当前键，可覆盖默认参数。|Render the selected key with optional parameter overrides.|string result = msg.Render();|供显示的字符串。|Display string.
RenderToParts|渲染当前键，保留文本、表达式和标记的边界。|Render the selected key with literal, expression and markup boundaries.|var segments = msg.RenderToParts();|按顺序排列的消息片段。|Ordered message parts.
Fits|渲染后与最大宽度比较。动态消息需逐个测试分支。|Compare a rendered branch against its width limit. Test other branches separately.|bool fits = msg.Fits();|未超出约束时为真。|True when within the limit.
Width|计算这次渲染后的显示格数。|Measure this rendering in display cells.|int cells = msg.Width();|估算格数，单位与 MaxWidth 相同。|Estimated cells in the same unit as MaxWidth.
CliffMessageMetadata|将实际生效的语言和翻译依据交给审校界面。|Locale and resolved translation guidance for a review UI.|CliffMessageMetadata data = msg.Meta();↵Console.WriteLine(data.Context);
CliffMessageRecord|连接完整键与原文档、原条目和所在组。|Connect an ID to its document, original node and section.|CliffMessageRecord row = app.Query(new CliffEntryQuery()).First();↵Console.WriteLine(row.CanonicalId);
CliffMissingBehavior|选择缺键时显示键、原文、空串或抛出异常。|Display the key, source, empty output or throw on a missing entry.|var opts = new CliffI18nOptions { Missing = CliffMissingBehavior.Throw };
CliffResolvedEntryId|区分命中、缺失和有歧义的查询。|Identify successful, missing and ambiguous lookups.|CliffResolvedEntryId found = msg.Resolve();↵Console.WriteLine(found.Exists);
CliffStatusCounts|同时提供总数和按状态统计的记录数。|Total and per-stage record counts.|CliffStatusCounts counts = app.StatusCounts();↵Console.WriteLine(counts.Translated);
Get|用动态状态名读取计数，适用于遍历筛选项。|Read a count by dynamic status name for filter lists.|int count = app.StatusCounts().Get("translated");|该状态的条目数，未记录时为 0。|Entry count for the stage, zero if absent.
CliffTargetPresence|按是否提供译文而非工作流阶段筛选。|Filter by target presence independently of review state.|var filter = new CliffEntryQuery { Target = CliffTargetPresence.Missing };
IcuDialect|区分普通文本、MessageFormat 1 与 2。|Distinguish plain text and MessageFormat 1 or 2.|var names = IcuMessageFormat.ArgumentNames("{name}", IcuDialect.MessageFormat1);
IcuFormatException|消息模式不合法或渲染失败，可能携带出错字符的位置。|Pattern or rendering error with optional character location.|var error = new IcuFormatException("Missing brace", 5);
IcuFormatOptions|配置本次消息使用的语言、双向文本隔离和扩展函数。|Locale, bidirectional isolation and functions for one rendering.|var opts = IcuFormatOptions.ForLocale("en-US");↵opts.BidiIsolation = true;
ForLocale|为指定语言建立格式化配置。|Create formatting options for a locale.|var opts = IcuFormatOptions.ForLocale("en-US");|可继续设置的 IcuFormatOptions。|Customizable IcuFormatOptions.
IcuFunctionFormatter|自定义格式化委托。根据值、选项和区域生成文本。|Custom formatter delegate converting a value with options and culture.|IcuFunctionFormatter formatter = (v, opts, culture) => Convert.ToString(v, culture) ?? "";
IcuFunctionFormatter.Invoke|直接调用自定义格式化器，单独测试区域相关行为。|Test the formatter directly using a chosen culture.|string rendered = fmt.Invoke(42, new Dictionary<string, string>(), CultureInfo.InvariantCulture);|格式化后的字符串。|Formatted text.
IcuFunctionSelector|自定义选择委托，根据值和区域给出可匹配的分支名。|A selector delegate mapping a value and culture to candidate branches.|IcuFunctionSelector selector = (v, culture) => new[] { v?.ToString() ?? "other" };
IcuFunctionSelector.Invoke|计算当前输入可选择的分支。|Compute branch matches for this input.|var matches = choose.Invoke("one", CultureInfo.InvariantCulture);|只读候选名称列表。|Read-only list of candidate names.
IcuFunctionRegistry|按函数名管理自定义格式化器和分支选择器。|Registry of named formatters and optional selectors.|var custom = IcuFunctionRegistry.CreateDefault();↵custom.Register("demo", fmt);
Contains|添加扩展前检查函数名是否已注册。|Check whether a function is already registered.|bool known = registry.Contains("demo");|存在同名函数时为真。|True for a registered name.
Register|给当前注册表添加格式化器及可选选择器。|Install a formatter and optional selector in this registry.|registry.Register("demo", fmt, choose);|无返回值，改变注册表内容。|Void. Mutates the registry.
CreateDefault|创建含默认函数的独立注册表。|Create a fresh registry populated with built-in functions.|var functions = IcuFunctionRegistry.CreateDefault();|可扩展的注册表实例。|Extensible function registry.
IcuMessageFormat|不依赖资源目录即可检查或渲染一段消息。|Inspect or render a pattern independently of a catalog.|string result = IcuMessageFormat.Format("Hello, {name}", values, "en-US");
ArgumentNames|按指定语法提取模式使用的参数，适合对比原文和译文。|Extract required names in a given dialect to compare source and target.|var names = IcuMessageFormat.ArgumentNames("{name}", IcuDialect.MessageFormat1);|参数名称列表。|List of argument names.
DetectDialect|根据模式内容判断可能的消息方言。显式声明的格式优先。|Infer likely dialect from a pattern. Respect explicit format declarations.|var dialect = IcuMessageFormat.DetectDialect("Hello, {name}");|推测的 IcuDialect。|Inferred IcuDialect.
MessagePart|保留渲染片段种类、输出值及可用的来源表达式。|Segment kind, rendered value and optional source expression.|var part = new MessagePart(MessagePartKind.Literal, "Hello");
MessagePartKind|区分固定文本、计算结果和标记，便于分别设置样式。|Distinguish literal, expression and markup segments for styling.|bool literal = msg.RenderToParts().First().Kind == MessagePartKind.Literal;
`;

export const authoring = String.raw`
CliffCatalogAttribute|在 C# 声明上标注项目和家族，供提取工具生成文件头。|Annotate C# declarations with namespace and clan for header extraction.|var attr = new CliffCatalogAttribute("demo", "settings") { SourceLanguage = "en-US" };
CliffGroupAttribute|声明资源分组和组内共享的默认值。|Declare a group and its shared defaults.|var attr = new CliffGroupAttribute { Path = "video", Type = "label" };
CliffMessageAttribute|为单个源字符串补充固定 ID 和译者说明。|Assign a stable ID and guidance to an individual source string.|var attr = new CliffMessageAttribute { Id = "resolution", Context = "Video settings" };
CliffNaming|在源码名称和资源键之间转换推荐风格。转换后检查名称碰撞。|Convert between source and resource naming styles. Check collisions afterwards.|Console.WriteLine(CliffNaming.ToKebabCase("SaveAs"));
ToKebabCase|把源码名称变成短横线分隔的资源名称。|Turn a source identifier into a hyphenated resource name.|string id = CliffNaming.ToKebabCase("SaveAs");|规范化名称，例如 save-as。|Normalized name such as save-as.
ToPascalCase|为 C# 声明构造单词首字母大写的名称。|Produce a PascalCase identifier for a C# declaration.|string name = CliffNaming.ToPascalCase("save-as");|推荐的代码名称，例如 SaveAs。|Proposed code identifier, for example SaveAs.
CliffCatalogBuilder|逐个创建单一目标语言的组和消息。使用 BuildValidated 在交付前检查。|Build sections and messages for one target language. Use BuildValidated before handoff.|var draft = new CliffCatalogBuilder("demo", "settings", "en-US", "zh-CN");↵draft.Group("video").Entry("back").Source("Back").Type("label");
CliffGroupBuilder|设置当前组的默认值并创建其下的消息。|Set section defaults and start messages in the section.|var section = builder.Group("audio").Type("label");
CliffEntryBuilder|为一个局部键填写原文、译文与审校信息。|Supply text and review information for a local key.|var item = builder.Group("audio").Entry("mute").Source("Mute").Type("verb");
CliffCatalogSetBuilder|共享原文与分组声明，一次为多个目标语言生成文档。|Share source and section declarations across multiple target documents.|var catalogs = new CliffCatalogSetBuilder("demo", "settings").Targets("zh-CN", "de-DE");
CliffCatalogSetGroupBuilder|在多语言集合中共享组级字段，避免逐语言重复定义。|Share group fields across the locales in a set.|var section = multi.Group("audio").Type("label");
CliffCatalogSetEntryBuilder|为同一源文分配多个语言的译文。|Assign translations in multiple languages to a single source.|var item = multi.Group("audio").Entry("mute").Source("Mute").Target("zh-CN", "静音");
CliffCatalogFile|按语言和家族规划写入路径，并与已有工作文件合并。|Plan a path by language and clan and merge with an existing working file.|var location = CliffCatalogFile.PathFor("Localization", doc);
CliffCatalogMergeOptions|控制添加、更新、保留缺失条目及是否允许覆盖已审校的译文。|Choose which records to add, update or keep, including protection for reviewed translations.|var opts = new CliffCatalogMergeOptions { KeepMissing = true, OverwriteReviewed = false };
CliffCatalogMergeResult|区分新增、更新与原样保留的记录，交付前检查冲突。|Separate added, updated and retained records and check conflicts before delivery.|var result = builder.MergeInto(doc);↵Console.WriteLine(result.HasConflicts);
Build|取出当前单语言模型，适合继续编辑。|Get the current single-locale model for further editing.|var model = builder.Build();|同一文档对象，不执行最终校验。|The underlying document without a validation pass.
BuildValidated|先检查文档，再获取可交付的模型。|Validate the assembled catalog before accessing it.|var model = builder.BuildValidated();|通过时返回文档。有错误时抛出 CliffI18nException。|Document on success. Errors raise CliffI18nException.
BuildDocuments|按目标语言展开共享声明。|Expand shared declarations into one document per target.|var docs = multi.BuildDocuments();|只读文档列表。|Read-only list of documents.
BuildDocument|只为指定语言生成模型，不写文件。|Materialize one locale in memory.|var model = multi.BuildDocument("zh-CN");|该语言的资源文档。|Resource document for this language.
MergeInto|把新声明与既有目录对齐，保留需要审校的冲突。|Align incoming declarations with an existing catalog and surface conflicts.|var delta = builder.MergeInto(doc, new CliffCatalogMergeOptions { OverwriteReviewed = false });|合并候选文档、计数和诊断。|Proposed model, counts and diagnostics.
CliffCatalogFile.Merge|在内存中按键对照两个目录，便于写出前预览差异。|Match two catalogs in memory for a preview before saving.|var delta = CliffCatalogFile.Merge(doc, builder.Build());|带冲突标记、计数和文档的结果。|Result with conflict flag, counts and document.
PathFor|由根目录、目标语言和家族计算默认路径。|Compute the default path from root, locale and clan.|string output = CliffCatalogFile.PathFor("Localization", doc);|目标文件路径，尚未写入。|Destination path without writing.
CliffCatalogFile.Write|按默认布局将资源合并并写入指定根目录。先在独立输出目录检查结果。|Merge and write a catalog under a root using the default layout. Try a separate output directory first.|var saved = CliffCatalogFile.Write("Preview", doc);|写入对应的合并结果。|Merge result for this write.
CliffCatalogBuilder.WriteTo|将单语言构建结果合入目标路径，可能更新已有资源。|Merge and save one locale, potentially updating an existing file.|var saved = builder.WriteTo("Preview");|此文件的合并结果。|Merge result for this file.
CliffCatalogSetBuilder.WriteTo|按语言展开并写入整套资源。已有文件按合并选项处理。|Expand and write each locale using the requested merge policy.|var saved = multi.WriteTo("Preview");|每份文件各自的合并结果列表。|List of merge results, one per file.
ResourceEntry|中间资源记录，用同一个键关联原文、译文和可选元数据。|Intermediate entry joining source, translation and optional metadata by key.|var row = new ResourceEntry(key, "Resolution", "分辨率", "translated");
ResourceKeyStyle|选择交换文件使用完整 ID 或局部键。不同组复用名称时保留完整键。|Use full IDs or local names in exports. Prefer full IDs for repeated names.|var opts = new ResourceWriteOptions { KeyStyle = ResourceKeyStyle.CanonicalId };
ResourceReadOptions|为外部格式缺失的身份和语言补默认值，并选择导入文本属于哪一侧。|Supply missing identity and language metadata and choose which side receives the imported text.|var opts = new ResourceReadOptions { Namespace = "demo", Clan = "settings", TargetLanguage = "zh-CN" };
ResourceWriteOptions|控制键风格、原文或译文选择及是否附带元数据。|Control exported key style, text side and optional metadata.|var opts = new ResourceWriteOptions { UseTarget = true, IncludeMetadata = true };
ResourceReadResult|把导入文档与转换器报告放在一起，有错误时先检查诊断。|Imported model and converter diagnostics. Check errors before accepting it.|ResourceReadResult data = converter.Read(converter.Write(doc), readOptions);↵Console.WriteLine(data.HasErrors);
IResourceConverter|提供不同文本交换格式共用的读写接口。|Shared reader and writer contract for text-based exchange formats.|IResourceConverter adapter = new PoResourceConverter();↵string po = adapter.Write(doc);
ResxExporter|将原文和译文转换为中性与指定区域性的 RESX 资源。|Turn source and translation into neutral and localized RESX resources.|var output = ResxExporter.Export(doc);
Export|生成 RESX 内容及建议文件名，当前步骤不写入磁盘。|Build RESX contents and suggested filenames without writing them.|var output = ResxExporter.Export(doc, new ResxExportOptions { IncludeComments = true });|包含 Files、Diagnostics 和 HasErrors 的导出结果。|Export result with Files, Diagnostics and HasErrors.
ExportToDirectory|将 RESX 写入指定目录，注意与已有同名文件的关系。|Write RESX resources to the destination. Check for existing files with the same names.|var output = ResxExporter.ExportToDirectory(doc, "Preview");|输出文件记录和诊断。|Written file records and diagnostics.
ResxExportOptions|设置资源基本名称、键样式、校验、注释和输出角色。|Configure base name, key style, validation, comments and output role.|var opts = new ResxExportOptions { BaseName = "Settings", Role = ResxExportRole.Both };
ResxExportResult|按文件查看导出的区域性、内容和诊断。|Inspect the generated cultures, contents and diagnostics for one export.|ResxExportResult output = ResxExporter.Export(doc);↵Console.WriteLine(output.Files.Count);
ResxExportRole|选择只生成中性资源、目标语言资源或两者。|Select neutral, target-language or both RESX outputs.|var opts = new ResxExportOptions { Role = ResxExportRole.Neutral };
ResxFile|表示一个已生成的 RESX 文件及其区域性标记。|One generated RESX file with culture metadata.|ResxFile file = resx.Files.First();↵Console.WriteLine(file.FileName);
ResxImporter|按键关联中性和本地化资源，恢复为可编辑的 CLIFF 文档。|Pair neutral and localized resources by key for editing in CLIFF.|var output = ResxImporter.Import(neutral, localized, new ResxImportOptions { TargetLanguage = "zh-CN" });
Import|从内存中的 RESX XML 读取原文和可选译文。|Read source and optional translation from RESX XML in memory.|var data = ResxImporter.Import(neutral, localized, new ResxImportOptions { TargetLanguage = "zh-CN" });|含文档和诊断的导入结果。|Import result with document and diagnostics.
ImportFiles|打开磁盘上的中性和区域性文件并对齐资源键。|Load neutral and localized files from disk and align their keys.|var data = ResxImporter.ImportFiles("Settings.resx", "Settings.zh-CN.resx", new ResxImportOptions { TargetLanguage = "zh-CN" });|含文档和诊断的结果，文件访问问题需要处理异常。|Model and diagnostics. Handle file access exceptions separately.
ResxImportOptions|指定文件中没有的身份和语言信息，并决定是否从注释恢复元数据。|Supply missing identity and languages and choose whether to read comments as metadata.|var opts = new ResxImportOptions { ParseComments = true, TargetLanguage = "zh-CN" };
ResxImportResult|检查导回的模型以及无法完整恢复的字段。|Review the reconstructed model and recovery issues.|ResxImportResult output = ResxImporter.Import(neutral, localized, new ResxImportOptions { TargetLanguage = "zh-CN" });↵Console.WriteLine(output.HasErrors);
ResxKeyStyle|决定 RESX 键是完整路径还是短名称，导入和导出时需保持一致。|Choose full paths or short names consistently on import and export.|var opts = new ResxExportOptions { KeyStyle = ResxKeyStyle.CanonicalId };
CSharpCatalogGenerator|从多语言集合生成可编译的 C# 资源目录。|Generate a C# catalog from an aligned translation set.|var source = CSharpCatalogGenerator.Generate(set);
CSharpCatalogGenerator.Generate|按命名空间、类名和层级配置产生 C# 代码。|Generate C# source with the selected namespace, class and nesting.|var source = CSharpCatalogGenerator.Generate(set, new CatalogGenerationOptions { ClassName = "AppStrings" });|包含建议文件名和 C# 源码的 GeneratedFile。|GeneratedFile with suggested filename and C# source.
CatalogGenerationOptions|配置生成的类型名、文件名、层级和是否暴露常量。|Configure generated type, filename, nesting and constants.|var opts = new CatalogGenerationOptions { ClassName = "AppStrings", GenerateConstants = true };
GeneratedFile|将生成结果的文件名和文本一起交给写出步骤。|Pair a suggested filename with generated content for the write step.|GeneratedFile file = JsonCatalogGenerator.Generate(set);↵Console.WriteLine(file.FileName);
JsonCatalogGenerator|从语言集合导出供运行时消费的 JSON 资源。|Create runtime JSON from an aligned translation set.|var output = JsonCatalogGenerator.Generate(set);
JsonCatalogGenerator.Generate|将已对齐的翻译单元写成 JSON 文本。|Serialize aligned units as JSON text.|var output = JsonCatalogGenerator.Generate(set, new JsonCatalogOptions { Indented = true });|带文件名和 JSON 正文的对象，不主动写盘。|Filename and JSON content without a disk write.
JsonCatalogOptions|指定 JSON 文件名和是否缩进，影响生成物的可读性。|Select the JSON filename and indentation for readable output.|var opts = new JsonCatalogOptions { FileName = "strings.json", Indented = true };
CliffKeyAnalyzer|在 Roslyn 分析阶段定位找不到的键。作为分析器引用安装。|Flag unknown keys during Roslyn analysis. Install as an analyzer reference.|<PackageReference Include="CliffFormat.I18n.Generators" Version="@RELEASE" PrivateAssets="all" />
CliffKeyGenerator|用 CliffTranslation 指定输入。构建目标将资源传给 Roslyn 的 AdditionalFiles，编译器再增量生成键声明。|Select resources with CliffTranslation. The build target forwards them to Roslyn as AdditionalFiles to generate key declarations incrementally.|<CliffTranslation Include="Localization/**/*.cliff" />
CliffKeyAnalyzer.Initialize|由 Roslyn 调用，注册未知键检查。应用通过项目引用启用。|Roslyn calls this to register key checks. Enable it through the project file.|<PackageReference Include="CliffFormat.I18n.Generators" Version="@RELEASE" PrivateAssets="all" />|无返回值，编译器通过诊断报告发现的问题。|Void. The compiler reports findings through diagnostics.
CliffKeyGenerator.Initialize|由 Roslyn 在增量生成管线中注册输入和输出。更换资源目录时调整 CliffTranslation 即可。|Roslyn registers resource inputs and source outputs in the incremental pipeline. Change CliffTranslation to select another folder.|<CliffTranslation Include="Localization/**/*.cliff" />|无返回值，生成物进入当前编译。|Void. Generated sources join the compilation.
GenerateCliffResx|在 MSBuild 中把 CLIFF 项目项转换为 RESX，输出目录应专供生成物使用。|Convert CLIFF items to RESX during MSBuild. Use a dedicated output directory.|<GenerateCliffResx Sources="@(CliffResource)" OutputDirectory="$(IntermediateOutputPath)cliff" />
Execute|由 MSBuild 在任务执行阶段调用，按输入设置生成资源并报告构建问题。|Run RESX generation under MSBuild and log build issues using the task settings.|<GenerateCliffResx Sources="@(CliffResource)" OutputDirectory="$(IntermediateOutputPath)cliff" RemoveStaleFiles="false" />|成功时为 true，失败时查看构建日志。|True on success. Inspect build logs on failure.
`;
export const setters = String.raw`
Context|添加场景说明供译者判断用途|Set guidance for interpreting the message|"Video settings"
Emotion|提供语气标签列表|Supply tone tags|"calm"
MaxWidth|设置最大显示格数|Set the display width in cells|12
Extension|附加项目扩展字段|Attach a project extension|"x-owner", "video"
Type|选择封闭词表中的用途|Choose a role from the controlled vocabulary|"label"
Reference|添加控件的来源位置|Add a source location|"menu.cs:42"
Reviewer|记录最后审校者|Set the reviewer identity|"Lin"
Status|标记当前翻译阶段|Mark the workflow stage|"initial"
Target|设置目标文本|Set the target text|"返回"
Source|设置原始文案|Set source text|"Back"
Title|设置文档标题|Set a catalog title|"Settings"
Info|添加本批资源的项目背景|Describe the catalog background|"Demo application"
Standard|规定共享翻译要求|Specify translation requirements|"Keep labels short"
Variant|选择普通文档或术语表|Choose messages or glossary|CliffVariant.Standard
Dependency|记录参考资源的相对路径|Add a relative reference|"terms.cliff"
TargetLanguage|增加要构建的目标语言|Add a target locale|"de-DE"
Targets|一次增加多种目标语言|Add multiple target locales|"fr-FR", "ja-JP"
`;
