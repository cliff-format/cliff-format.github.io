import { describe } from "./signatures.mjs";
import { article, rows } from "./catalog.mjs";
import * as terms from "./terms.mjs";

const normalize = key => key.replaceAll("_", "").toLowerCase();
const notes = new Map(Object.values(terms).flatMap(sheet => rows(sheet)
  .flatMap(([keys,zh,en]) => keys.split(" ").map(key => [normalize(key), [zh, en]]))));
const packages = { javascript:"@cliff-format/", python:"cliff_format", dotnet:"" };

export function reference(sdk, snapshot, version, release, english) {
  const lang = english ? 1 : 0;
  const groups = describe(sdk, snapshot);
  const all = groups.flatMap(g => g.symbols);
  return groups.map(({group,symbols}) => {
    function annotate(item, method) {
      const unit=method ?? item;
      const key=item.name+"."+unit.name;
      const source = article(sdk,group,item,method);
      if (!source?.[lang] || !source[2]) throw Error("Missing API article " + key);
      let example=source[2].replaceAll("↵","\n").replaceAll("@VERSION",version).replaceAll("@RELEASE",release);
      let purpose=source[lang];
      if (sdk==="javascript" && version!=="1.2") {
        if (item.name==="IcuFormatOptions") purpose=english?"Override currency or time zone for this rendering.":"仅为本次渲染覆盖币种或时区。";
        example=example.replaceAll('dialect: "mf1"', 'timeZone: "UTC"');
      }
      let result=source[3+lang];
      const type=unit.kind==="type";
      const ctor=type && (unit.dataClass || unit.args.length || unit.signature.includes("constructor(") ||
        (sdk==="dotnet" && unit.signature.includes(item.name+"(")));
      if (!result && ctor) result=english ? "A new "+item.name+" instance.": "新建的 "+item.name+" 实例。";
      if ((method || unit.kind==="fn") && !result) throw Error("Missing return notes " + key);
      function field(part) {
        const {name, signature}=part;
        const variants=[key+"."+name,unit.name+"."+name,item.name+"."+name,name];
        if(name==="group" && /: (Cliff)?Group\b|CliffGroup group/.test(signature))variants.unshift("effective.group");
        if(name==="style" && sdk==="python" && item.name==="serialize") variants.unshift("styleSerialize");
        if(name==="text" && ["isName","isTag","isStyleIdentifier","hasStyleObligation","is_name","is_tag","is_style_identifier"].includes(unit.name))
          variants.unshift("CliffIdentifier.value");
        const target = (name==="options" || name==="pluginOptions") ?
          all.find(t => t.kind==="type" && /Options$|EntryQuery|Config$/.test(t.name) && new RegExp("\\b"+t.name+"\\b").test(signature)) : undefined;
        let meaning=variants.map(alias=>notes.get(normalize(alias))).find(Boolean)?.[lang];
        if(target) meaning ??= article(sdk, group, target)[lang];
        else if(name==="options" && !meaning) {
          if(signature.includes("cause"))meaning=english?"Optional cause preserving the underlying error.":"可用 cause 附上底层错误。";
          else if(signature.includes("dialect"))meaning=english?"Override message syntax, locale, currency or time zone for this rendering.":"仅为本次渲染指定消息语法、语言、币种或时区。";
          else if(signature.includes("locale"))meaning=english?"Rendering locale, currency and time zone overrides.":"本次渲染的语言、币种和时区设置。";
          else if(signature.includes("ResolvedCliffOptions"))meaning=english?"Resolved scanner settings from resolveCliffOptions.":"由 resolveCliffOptions 计算的扫描配置。";
          else if(signature.includes("IReadOnlyDictionary"))meaning=english?"Named options passed to this ICU function.":"传给 ICU 函数的命名选项。";
        }
        if(!meaning)throw Error("Missing argument notes "+key+" "+signature);
        return { name, signature, meaning, link:target?.id, target:target?.name };
      }
      const fields=(unit.fields ?? []).map(field);
      const args=unit.args.map(field);
      return { name:unit.name, purpose, result, example, args, fields, dataClass:unit.dataClass,
        signature:unit.signature, kind:unit.kind ?? "fn" };
    }
    return {
      group,
      title:packages[sdk]+(sdk==="python" ? group==="core"?"":".converter" : group),
      items:symbols.map(item => {
        const counts=new Map();
        const methods=item.methods.map(m=>{
          const n=(counts.get(m.name) ?? 0)+1;
          counts.set(m.name,n);
          const part=m.name.replace("operator ", "op-").replace("<", "lt").replace(">", "gt").replace("=","e");
          return { ...annotate(item,m), id:item.id+"-"+part+(n===1?"":"-"+n) };
        });
        return { ...annotate(item),id:item.id,category:item.category,methods };
      }),
    };
  });
}

export function sdkRelease(sdk, version) {
  if (sdk === "dotnet") return version === "1.2" ? "1.3.0" : "1.2.0";
  return version === "1.2" ? "0.3.0" : "0.2.1";
}

export function apiModules(sdk, snapshot, version, english, translations) {
  const sections = reference(sdk, snapshot, version, sdkRelease(sdk, version), english);
  // The lite entry re-exports the runtime, but supplies a different createI18n.
  // Keep shared types and their permalinks on the main entry.
  if (sdk === "javascript") {
    const factory = sections.find(s => s.group === "i18n").items.find(i => i.name === "createI18n");
    sections.push({
      group: "i18n/lite", title: "@cliff-format/i18n/lite",
      items: [{
        ...factory, id: "i18n-lite-createI18n",
        purpose: english
          ? "Create a locale instance without loading the full ICU adapter. Unless you provide options.icu, it uses createLiteIcu for simple placeholders."
          : "创建语言实例并按需加载资源。未传 options.icu 时，使用 createLiteIcu 处理简单占位符，无需加载完整 ICU 适配器。",
        result: english
          ? "An I18n instance with scoped lookup and locale switching. This example renders 分辨率."
          : "提供作用域查询和语言切换的 I18n 实例。示例渲染结果为“分辨率”。",
        example: 'const app = createI18n({ locale: "zh-CN", resources: [doc] });\nconst { t } = app.scope({ namespace: "demo", clan: "settings", group: "video" });\nconsole.log(t.render("resolution"));',
      }],
    });
  }
  for (const section of sections) {
    section.slug = sdk + "/api/" + section.group.toLowerCase().replaceAll(/[./]/g, "-");
    for (const item of section.items) {
      item.slug = section.slug + "/" + item.name;
      for (const method of item.methods) {
        method.slug = item.slug + "/" + method.id.slice(item.id.length + 1);
      }
      // A discriminated union can repeat a field across multiple variants.
      // Keep the full declaration, with one bookmark per property name.
      const seen = new Set();
      for (const field of item.fields) {
        const name = field.name.replace(/^"|"$/g, "");
        if (seen.has(name)) continue;
        seen.add(name);
        field.id = item.id + "-field-" + name;
      }
    }
  }
  if (translations) {
    const translate = text => {
      const value = translations[text];
      if (!Object.hasOwn(translations, text) || !value?.trim()) {
        throw new Error("Missing API translation: " + text);
      }
      return value;
    };
    for (const section of sections) for (const item of section.items) {
      for (const part of [item, ...item.methods]) {
        part.purpose = translate(part.purpose);
        if (part.result) part.result = translate(part.result);
        // The lite factory shares its source parameters with createI18n.
        for (const key of ["args", "fields"]) {
          part[key] = part[key].map(field => ({ ...field, meaning: translate(field.meaning) }));
        }
      }
    }
  }
  return sections;
}
