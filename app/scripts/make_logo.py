"""Draws the logo, the halo and dot, from the letters of Instrument Serif (OFL 1.1).
Needs fonttools and brotli. Usage: make_logo.py <instrument-serif-latin-400-normal.woff2> <output folder>"""
import sys
from pathlib import Path

from fontTools.misc.transform import Transform
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

font = TTFont(sys.argv[1])
glyphs, cmap, UPM = font.getGlyphSet(), font.getBestCmap(), font["head"].unitsPerEm
SUBTITLE = "A Historical Atlas of the Christian World"


def bounds(ch):
    pen = BoundsPen(glyphs)
    glyphs[cmap[ord(ch)]].draw(pen)
    return pen.bounds


def write(text, size, x, y, track=0.0):
    """The text as one path, starting at x on the baseline y. Returns the path and where it ends."""
    pen, k = SVGPathPen(glyphs, lambda v: f"{v:.2f}".rstrip("0").rstrip(".")), size / UPM
    for ch in text:
        g = glyphs[cmap[ord(ch)]]
        g.draw(TransformPen(pen, Transform(k, 0, 0, -k, x, y)))
        x += g.width * k + track * size
    return pen.getCommands(), x - track * size


def halo(cx, cy, r):
    """A ring that swells on its sides like a written O, and one place inside it."""
    a, b = r * 0.80, r * 0.905
    ring = f"M{cx-r:.2f},{cy:.2f}a{r:.2f},{r:.2f} 0 1 0 {2*r:.2f},0a{r:.2f},{r:.2f} 0 1 0 {-2*r:.2f},0Z"
    inner = f"M{cx-a:.2f},{cy:.2f}a{a:.2f},{b:.2f} 0 1 1 {2*a:.2f},0a{a:.2f},{b:.2f} 0 1 1 {-2*a:.2f},0Z"
    return (f'<g transform="rotate(-14 {cx:.2f} {cy:.2f})"><path fill-rule="evenodd" d="{ring}{inner}"/></g>'
            f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r*0.135:.2f}"/>')


def lockup(size=200):
    k = size / UPM
    cap = bounds("I")[3] * k
    r = cap * 0.56
    base = cap * 1.12 + 6
    cy = base - cap / 2
    x = 6 + 2 * r + size * 0.055
    name, end = write("ikoumene", size, x, base, 0.004)
    # The subtitle runs the full width of the name.
    trial = write(SUBTITLE, 100, 0, 0, 0.02)[1]
    sub = (end - 10) / trial * 100
    small, _ = write(SUBTITLE, sub, 8, base + sub * 1.42, 0.02)
    w, h = end + 6, base + sub * 1.42 + sub * 0.34
    mark = f'<g class="logo-mark" style="color:var(--mark,#e3bd6b)" fill="currentColor">{halo(6 + r, cy, r)}</g>'
    full = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {h:.1f}" fill="currentColor">{mark}<path d="{name}"/><path class="sub" d="{small}"/></svg>'
    short = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {base + 8:.1f}" fill="currentColor">{mark}<path d="{name}"/></svg>'
    return full, short


out = Path(sys.argv[2])
full, short = lockup()
(out / "halo.svg").write_text(full + "\n")
(out / "halo-name.svg").write_text(short + "\n")
(out / "halo-symbol.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g style="color:var(--mark,#e3bd6b)" fill="currentColor">{halo(50, 50, 47)}</g></svg>\n')
# The browser tab is tiny, so the dot is larger there, and the dark ground keeps the gold clear on any browser.
(out / "tab.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#0f1b28"/><g fill="#e3bd6b">{halo(50, 50, 39)}<circle cx="50" cy="50" r="9"/></g></svg>\n')
