"""Build the complementary Japanese and Korean WOFF2 faces with fontTools.

Pass the two upstream TTFs listed in public/fonts/NOTICE.md. The original
Smiley Sans release stays intact and supplies all characters it supports.
"""

import argparse
import hashlib
import math
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

FONTS = Path(__file__).resolve().parents[1] / "assets" / "fonts"
JP_HASH = "c2f3b4d463500a2ddcd3849cded1fceeb9fd6d1c32e6cbecd568453ba50fc68f"
KR_HASH = "c3a8ec0ff9ac2604136e1597e118966e96ff8603f6113379597bbf07dc2e9196"


def source(path, expected):
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise ValueError(f"Unexpected font version: {path}. Check the license and glyphs before upgrading.")
    return TTFont(path)


def japanese():
    # JIS X 0208 rows 16–84 contain the level 1 and level 2 kanji.
    text = "".join(bytes((row + 160, cell + 160)).decode("euc_jp", "ignore")
                   for row in range(16, 85) for cell in range(1, 95))
    return set(map(ord, text + "々〆・ヶヵ"))


def build(label, font, codes, transform, location=None):
    family = "CLIFF " + label
    cmap = font.getBestCmap()
    outlines = font.getGlyphSet(location=location)
    mapping = {}
    glyphs = {".notdef": TTGlyphPen(None).glyph()}
    for point in sorted(codes):
        name = f"uni{point:04X}"
        recording = DecomposingRecordingPen(outlines)
        outlines[cmap[point]].draw(recording)
        pen = TTGlyphPen(None)
        recording.replay(TransformPen(pen, transform))
        glyphs[name] = pen.glyph()
        if not glyphs[name].numberOfContours:
            raise ValueError(f"Empty glyph U+{point:04X}")
        mapping[point] = name

    builder = FontBuilder(1000, isTTF=True)
    builder.setupGlyphOrder(list(glyphs))
    builder.setupCharacterMap(mapping)
    builder.setupGlyf(glyphs)
    builder.setupHorizontalMetrics({name: (800, glyph.xMin) for name, glyph in glyphs.items()})
    builder.setupHorizontalHeader(ascent=970, descent=-230, lineGap=0)
    builder.setupNameTable({
        "familyName": family, "styleName": "Regular", "fullName": family + " Regular",
        "psName": "CLIFF" + label + "-Regular", "uniqueFontIdentifier": family + " Regular 1.0",
        "version": "Version 1.000", "copyright": font["name"].getDebugName(0),
        "description": "Derived from " + ("Noto Sans JP" if location else "Smiley Sans Extend by Usagixineist"),
        "licenseDescription": font["name"].getDebugName(13),
        "licenseInfoURL": "https://openfontlicense.org/",
    })
    builder.setupOS2(sTypoAscender=970, sTypoDescender=-230, usWinAscent=970,
                     usWinDescent=230, usWeightClass=400, fsType=0, fsSelection=0x40)
    builder.setupPost(italicAngle=-8)
    builder.font.recalcTimestamp = False
    builder.font["head"].created = builder.font["head"].modified = font["head"].modified
    builder.font.flavor = "woff2"
    path = FONTS / f"Cliff{label}.woff2"
    builder.save(path)
    if set(TTFont(path).getBestCmap()) != codes:
        raise ValueError(f"Coverage changed during export: {path}")
    print(f"{path.name}: {len(codes)} characters, {path.stat().st_size:,} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("japanese", type=Path)
    parser.add_argument("korean", type=Path)
    args = parser.parse_args()
    jp = source(args.japanese, JP_HASH)
    kr = source(args.korean, KR_HASH)
    primary = TTFont(FONTS / "SmileySans-Oblique.ttf.woff2").getBestCmap()
    # Align the Japanese outlines to the 800-unit cell and 8° slant of the UI.
    shear = math.tan(math.radians(8))
    build("Japanese", jp, japanese() - primary.keys(),
          (0.74, 0, shear, 1, 30 - 380 * shear, 30), {"wght": 620})
    hangul = {point for point in kr.getBestCmap() if 0xAC00 <= point <= 0xD7A3}
    build("Hangul", kr, hangul - primary.keys(), (1, 0, 0, 1, 0, 0))
