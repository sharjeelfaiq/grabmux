"""Makes the font files of both apps and of the website from the official file of Google Sans (GM-519).

It is run by hand, only for a new version of the font, and its results are committed:

    pip install fonttools==4.69.1 brotli
    python -I shared/scripts/make-fonts.py "GoogleSans[GRAD,opsz,wght].ttf"
    npx prettier --write shared/fonts/google-sans.css

The file is https://github.com/google/fonts/blob/main/ofl/googlesans/GoogleSans[GRAD,opsz,wght].ttf
"""

import hashlib
import io
import pathlib
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

# Version 14.000. A new version gets its own checksum here, after its changes have been read.
SHA256 = "d0a87d835a944b8b40d0e82a5651bb59ab97b936a2aeed5946eb57e7b2a3a90a"
ROOT = pathlib.Path(__file__).resolve().parents[2]
PHONE = ROOT / "mobile/assets/fonts"
SCREEN = ROOT / "shared/fonts"

# As Google splits its fonts for websites. A page loads only the files whose letters it shows.
PARTS = {
    "arabic": "U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, "
    "U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC",
    "devanagari": "U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20A8, U+20B9, U+20F0, U+25CC, U+A830-A839, U+A8E0-A8FF",
    "cyrillic": "U+0301, U+0400-052F, U+1C80-1C8A, U+1D2B, U+1D78, U+20B4, U+2116, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F",
    "greek": "U+0370-03FF, U+1F00-1FFF",
    "vietnamese": "U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, "
    "U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB",
    "latin-ext": "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, "
    "U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF",
    # The last one wins where two have the same letter. The arrows and signs are those that the apps use.
    "latin": "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-200B, U+200E-206F, "
    "U+20AC, U+2122, U+2190-2199, U+2212, U+2215, U+FEFF, U+FFFD",
}
WEIGHTS = {"Regular": 400, "SemiBold": 600, "Bold": 700}


def numbers(ranges: str) -> set[int]:
    found: set[int] = set()
    for part in ranges.replace("U+", "").split(","):
        first, _, last = part.strip().partition("-")
        found.update(range(int(first, 16), int(last or first, 16) + 1))
    return found


def without_logo(font: TTFont) -> TTFont:
    """The word google_logo would be drawn as the logo of Google, also in the title of a video."""
    for lookup in font["GSUB"].table.LookupList.Lookup:
        for table in lookup.SubTable:
            table = getattr(table, "ExtSubTable", table)
            if hasattr(table, "ligatures"):
                for first, all_of_it in list(table.ligatures.items()):
                    kept = [one for one in all_of_it if not one.LigGlyph.endswith(".logo")]
                    if kept:
                        table.ligatures[first] = kept
                    else:
                        del table.ligatures[first]
            elif hasattr(table, "mapping") and lookup.LookupType in (1, 7):
                for before, after in list(table.mapping.items()):
                    if after.endswith(".logo"):
                        del table.mapping[before]
    return font


def fixed(source: str, **axes: int) -> bytes:
    """The font with some of its axes at one place. The next step needs it as a file."""
    font = instancer.instantiateVariableFont(without_logo(TTFont(source)), axes)
    file = io.BytesIO()
    font.save(file)
    return file.getvalue()


def save(font: TTFont, letters: set[int], file: pathlib.Path) -> None:
    options = subset.Options()
    # Digits of equal width are asked for by the apps. Everything else that a script needs is kept by itself.
    options.layout_features += ["tnum"]
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14, 16, 17]
    options.hinting = False
    if file.suffix == ".woff2":
        options.flavor = "woff2"
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=letters)
    subsetter.subset(font)
    logos = [glyph for glyph in font.getGlyphOrder() if glyph.endswith(".logo")]
    if logos:
        raise SystemExit(f"The logo is still in it: {logos}")
    subset.save_font(font, str(file), options)
    print(f"{file.relative_to(ROOT).as_posix()}: {file.stat().st_size // 1000} KB, {len(font.getGlyphOrder())} glyphs")


def main(source: str) -> None:
    if hashlib.sha256(pathlib.Path(source).read_bytes()).hexdigest() != SHA256:
        raise SystemExit("This is not the file that was looked at. See SHA256 in this script.")
    everything = set().union(*map(numbers, PARTS.values()))
    for name, weight in WEIGHTS.items():
        # A phone draws everything with the letters for small text, because one file is one design.
        font = TTFont(io.BytesIO(fixed(source, wght=weight, opsz=17, GRAD=0)))
        for number in (1, 4, 6, 16):
            record = font["name"].getName(number, 3, 1, 0x409)
            if record:
                family = "GoogleSans" if number == 6 else "Google Sans"
                joined = {1: f"{family} {name}", 4: f"{family} {name}", 6: f"{family}-{name}", 16: family}
                font["name"].setName(joined[number], number, 3, 1, 0x409)
        save(font, everything, PHONE / f"GoogleSans-{name}.ttf")
    faces = []
    variable = fixed(source, GRAD=0)
    for part, ranges in PARTS.items():
        save(TTFont(io.BytesIO(variable)), numbers(ranges), SCREEN / f"google-sans-{part}.woff2")
        faces.append(
            "@font-face {\n  font-family: 'Google Sans';\n  font-style: normal;\n  font-weight: 400 700;\n"
            f"  font-display: swap;\n  src: url('./google-sans-{part}.woff2') format('woff2');\n"
            f"  unicode-range: {ranges};\n}}\n"
        )
    note = "/* Made by shared/scripts/make-fonts.py. A page loads only the files whose letters it shows. */\n"
    (SCREEN / "google-sans.css").write_text(note + "".join(faces), encoding="utf-8", newline="\n")


main(sys.argv[1])
