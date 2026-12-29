"""Makes the 1200 x 630 picture that Facebook and WhatsApp show when a TechTalk article is shared.

  python3 scripts/techtalk-card.py my-article     reads content/techtalk/my-article.md, writes img/techtalk/my-article.jpg
  python3 scripts/techtalk-card.py --default      writes img/share-techtalk.jpg, used by the feed page

Only needed for an article without its own photo. Needs Pillow (pip install pillow). Then run node scripts/techtalk.mjs.
"""
import pathlib
import re
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
W, H = 1200, 630
NAVY, BLUE, RED, PINK, SOFT = (5, 26, 73), (1, 56, 147), (230, 12, 39), (255, 196, 214), (205, 230, 255)
FONTS = {
    "bold": ["/usr/share/fonts/opentype/inter/Inter-Bold.otf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
             "/Library/Fonts/Arial Bold.ttf", "C:/Windows/Fonts/arialbd.ttf"],
    "regular": ["/usr/share/fonts/opentype/inter/Inter-Medium.otf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                "/Library/Fonts/Arial.ttf", "C:/Windows/Fonts/arial.ttf"],
}


def font(kind, size):
    for path in FONTS[kind]:
        if pathlib.Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default(size)


def wrap(draw, text, face, width, lines):
    words, out = text.split(), [""]
    for w in words:
        test = (out[-1] + " " + w).strip()
        if draw.textlength(test, font=face) <= width:
            out[-1] = test
        else:
            out.append(w)
    if len(out) > lines:
        out = out[:lines]
        while out[-1] and draw.textlength(out[-1] + "…", font=face) > width:
            out[-1] = out[-1].rsplit(" ", 1)[0]
        out[-1] += "…"
    return out


def card(kicker, title, subtitle, dest):
    im = Image.new("RGB", (W, H), NAVY)
    d = ImageDraw.Draw(im)
    ridge = [(0, 585), (150, 515), (240, 560), (400, 450), (500, 530), (610, 490), (760, 570), (900, 480), (1010, 545), (1200, 460)]
    d.polygon(ridge + [(1200, 630), (0, 630)], fill=BLUE)
    d.line(ridge, fill=RED, width=7, joint="curve")
    d.text((84, 88), kicker, font=font("regular", 30), fill=PINK)
    size = 76
    while True:
        face = font("bold", size)
        lines = wrap(d, title, face, 1030, 3)
        if size <= 50 or (len(lines) <= 2 and not lines[-1].endswith("…")):
            break
        size -= 6
    y = 140
    for line in lines:
        d.text((84, y), line, font=face, fill="white")
        y += int(size * 1.18)
    if subtitle:
        d.text((84, y + 14), wrap(d, subtitle, font("regular", 30), 1030, 1)[0], font=font("regular", 30), fill=SOFT)
    d.text((1116, 588), "prajapatijaishi.com.np", font=font("bold", 28), fill=SOFT, anchor="rs")
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, "JPEG", quality=86, optimize=True, progressive=True)
    print("wrote", dest.relative_to(ROOT))


def main(arg):
    if arg == "--default":
        card("Tech Hub", "TechTalk", "AI, databases and IT in plain words", ROOT / "img/share-techtalk.jpg")
        return
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", arg):
        sys.exit("give the article's file name without .md, like ai-in-banking")
    text = (ROOT / "content/techtalk" / (arg + ".md")).read_text(encoding="utf-8")
    meta = dict(re.findall(r"^([a-z_]+):[ \t]*(.+)$", text.split("\n---", 1)[0], re.M))
    clean = lambda s: s.strip().strip("\"'")
    card("TechTalk · " + clean(meta.get("category", "")), clean(meta["title"]), "", ROOT / "img/techtalk" / (arg + ".jpg"))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
