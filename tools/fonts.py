#!/usr/bin/env python3
"""글꼴을 웹용 조각으로 나눈다. 사이트를 만들 때는 필요 없고, 글꼴을 바꿀 때만 쓴다.
쓰는 법 : pip install fonttools brotli && python3 tools/fonts.py <NanumBarunpen·NanumBrush 가 있는 폴더> [자주 쓰는 글자를 셀 글 파일...]
OFL 의 「예약 이름」 조건 때문에 고친 글꼴의 이름은 Blotted Pen / Blotted Brush 로 바꾼다. 원본은 네이버 나눔글꼴이다."""
import sys, collections, pathlib
from fontTools import subset
from fontTools.ttLib import TTFont
src, texts = pathlib.Path(sys.argv[1]), sys.argv[2:]
out = pathlib.Path(__file__).resolve().parent.parent / "site/fonts"
ks = [bytes([a, b]).decode("euc-kr") for a in range(0xB0, 0xC9) for b in range(0xA1, 0xFF)]
count = collections.Counter(c for t in texts for c in pathlib.Path(t).read_text("utf8", "ignore"))
order = sorted(ks, key=lambda c: (-count[c], c))
basic = [chr(i) for i in range(0x20, 0x7F)] + list("‘’“”…·—–~×%℃「」『』《》〈〉①②③④⑤⑥©")
# 자주 쓰는 글자부터 잘게 나눈다. 한 화면에 나온 글자가 든 조각만 받으므로, 드문 글자 하나 때문에 큰 조각을 받지 않는다
PEN, BRUSH = [140, 280, 440, 620, 820, 1050, 1350, 1750], [90, 190, 300, 420, 560, 720, 900, 1120, 1400, 1800]
JOBS = [("pen-r", "NanumBarunpenR.ttf", "Blotted Pen", 400, PEN), ("pen-b", "NanumBarunpenB.ttf", "Blotted Pen", 700, PEN), ("brush", "NanumBrush.ttf", "Blotted Brush", 400, BRUSH)]
css = []
for key, file, family, weight, cut in JOBS:
    ends = [0, *cut, len(order)]
    for i, chars in enumerate([(basic if k == 0 else []) + order[ends[k] : ends[k + 1]] for k in range(len(ends) - 1)]):
        font = TTFont(src / file)
        o = subset.Options(); o.flavor = "woff2"; o.layout_features = ["kern", "liga"]; o.name_IDs = [0, 13, 14]; o.hinting = False; o.drop_tables += ["DSIG"]
        s = subset.Subsetter(o); s.populate(text="".join(chars)); s.subset(font)
        for nid, val in ((1, family), (2, "Bold" if weight == 700 else "Regular"), (4, family), (6, family.replace(" ", ""))):
            font["name"].setName(val, nid, 3, 1, 0x409)
        have = sorted(font.getBestCmap()); font.flavor = "woff2"; font.save(out / f"{key}{i}.woff2")
        runs = []
        for c in have:
            if runs and c == runs[-1][1] + 1: runs[-1][1] = c
            else: runs.append([c, c])
        rng = ",".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in runs)
        css.append(f'@font-face{{font-family:"{family}";font-weight:{weight};font-display:swap;src:url(fonts/{key}{i}.woff2) format("woff2");unicode-range:{rng}}}')
        print(key, i, len(have), (out / f"{key}{i}.woff2").stat().st_size)
(out.parent / "fonts.css").write_text("\n".join(css) + "\n")
