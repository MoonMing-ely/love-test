import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from fontTools import subset
from fontTools.ttLib import TTFont


ROOT = Path(__file__).resolve().parent.parent
BANK = ROOT / "data/questions.json"
OUTPUT = ROOT / "assets/fonts/LoveTestQuizSans-Regular.woff2"
FAMILY = "Love Test Quiz Sans"
POSTSCRIPT_NAME = "LoveTestQuizSans-Regular"


def build_font(source, font_number):
    questions = json.loads(BANK.read_text(encoding="utf-8"))["questions"]
    characters = {
        ord(character)
        for question in questions
        if question["status"] == "valid"
        for character in question["prompt"]
        if character not in "\r\n\t"
    }
    if not characters:
        raise ValueError("题库中没有可用于构建子集的有效题干")

    with TTFont(source, fontNumber=font_number, recalcTimestamp=False) as font:
        names = font["name"]
        if (names.getBestFamilyName(), names.getBestSubFamilyName()) != ("Noto Sans CJK SC", "Regular"):
            raise ValueError("原字体须为 Noto Sans CJK SC Regular")
        missing = characters.difference(font.getBestCmap())
        if missing:
            raise ValueError("原字体缺少题干字符 " + " ".join(f"U+{code:04X}" for code in sorted(missing)))

        options = subset.Options()
        options.name_IDs = ["*"]
        options.name_languages = ["*"]
        subsetter = subset.Subsetter(options)
        subsetter.populate(unicodes=characters)
        subsetter.subset(font)

        font_names = {1: FAMILY, 3: POSTSCRIPT_NAME, 4: FAMILY, 6: POSTSCRIPT_NAME, 16: FAMILY}
        for record in list(names.names):
            if record.nameID in font_names:
                names.setName(font_names[record.nameID], record.nameID, record.platformID, record.platEncID, record.langID)
        if "CFF " in font:
            cff = font["CFF "].cff
            cff.fontNames = [POSTSCRIPT_NAME]
            cff.topDictIndex[0].FamilyName = FAMILY
            cff.topDictIndex[0].FullName = FAMILY

        font.flavor = "woff2"
        with TemporaryDirectory(dir=OUTPUT.parent) as directory:
            candidate = Path(directory) / OUTPUT.name
            font.save(candidate)
            with TTFont(candidate) as built:
                if set(built.getBestCmap()) != characters:
                    raise ValueError("子集字符与有效题干不一致")
            candidate.replace(OUTPUT)
    return len(characters)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="从有效题干生成 WOFF2 字体子集")
    parser.add_argument("source", type=Path, help="Noto Sans CJK SC Regular 原字体")
    parser.add_argument("--font-number", type=int, default=-1, help="TTC 中的字体索引")
    args = parser.parse_args()
    count = build_font(args.source, args.font_number)
    print(f"{OUTPUT.name} 包含 {count} 个字符，共 {OUTPUT.stat().st_size} 字节")
