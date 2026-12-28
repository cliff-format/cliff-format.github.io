import ProseCode from "./ProseCode.astro";
import ProseListItem from "./ProseListItem.astro";
import ProseNote from "./ProseNote.astro";
import ProseTable from "./ProseTable.astro";

export const proseComponents = { pre: ProseCode, blockquote: ProseNote, table: ProseTable, li: ProseListItem };
