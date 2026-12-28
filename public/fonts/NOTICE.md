# Font notices

Smiley Sans, CLIFF Japanese, CLIFF Hangul, Noto, Field Sans, and JetBrains Mono are distributed under
the [SIL Open Font License 1.1](OFL.txt).

| File | Family | Copyright |
|---|---|---|
| `SmileySans-Oblique.ttf.woff2` | Smiley Sans（得意黑） | Copyright © 2022–2024 atelierAnchor |
| `CliffJapanese.woff2` | CLIFF Japanese, derived from Noto Sans JP | Copyright 2014–2021 Adobe |
| `CliffHangul.woff2` | CLIFF Hangul, derived from Smiley Sans Extend | Copyright © 2022–2023 atelierAnchor. Hangul additions by Usagixineist. |
| `NotoSansSC-subset.woff2` | Noto Sans SC | Copyright 2014-2025 Adobe and Google |
| `NotoSansKR-subset.woff2` | Noto Sans KR | Copyright 2014-2025 Adobe and Google |
| `FieldSans.woff2` | Field Sans（Noto Sans + Noto Sans KR derivative） | Copyright 2014-2025 Adobe and Google |
| `NotoSansArabic-subset.woff2` | Noto Sans Arabic | Copyright 2014-2025 Adobe and Google |
| `JetBrainsMono-400.woff2` | JetBrains Mono | Copyright 2020 The JetBrains Mono Project Authors |
| `JetBrainsMono-100-800.woff2` | JetBrains Mono（legacy source） | Copyright 2020 The JetBrains Mono Project Authors |

The site serves the unmodified WOFF2 from [Smiley Sans 2.0.1](https://github.com/atelier-anchor/smiley-sans/releases/tag/v2.0.1).
The production filename includes a content hash. The [upstream license](https://github.com/atelier-anchor/smiley-sans/blob/v2.0.1/LICENSE)
reserves the names “Smiley” and “得意黑”.

The two renamed supplements only supply missing characters. CLIFF Japanese
uses the [Noto Sans JP variable font](https://github.com/google/fonts/blob/main/ofl/notosansjp/NotoSansJP%5Bwght%5D.ttf)
with narrower, slanted outlines. Its [license](https://github.com/google/fonts/blob/main/ofl/notosansjp/OFL.txt)
reserves the name “Source”. CLIFF Hangul uses the 2,353 Korean syllables in
[SmileySans-Hangul+.ttf](https://github.com/Usagixineist/Smiley-Sans-Extend/blob/main/SmileySans-Hangul%2B.ttf)
from [Smiley Sans Extend](https://github.com/Usagixineist/Smiley-Sans-Extend).
The TTF's license metadata specifies SIL OFL 1.1. The build script checks
the SHA-256 digest of each input file before generating either supplement.

`FieldSans.woff2` is a renamed, normalized
derivative generated from Noto Sans KR and Noto Sans; its 126 glyphs cover
Latin Extended, Cyrillic, CJK, kana, and Hangul in one family.

`Inter-100-900.woff2` and `Manrope-200-800.woff2` are left over from an earlier
design and are no longer referenced by the stylesheets.

The CLIFF logo and wordmark are Copyright © 2026 CLIFF contributors and are
licensed under the MIT License; see `cliff/logos/README.md` in the repository.
