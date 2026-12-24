"""Draws the proposed logos from the letters of Instrument Serif (OFL 1.1).
Needs fonttools and brotli. Usage: make_logo.py <instrument-serif-latin-400-normal.woff2> <output folder>"""
import math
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


def world(cx, cy, r):
    """The T-O map: the ocean around, Asia above, Europe and Africa below, and the water between them."""
    R, g, c = r * 0.80, r * 0.075, r * 0.07  # the land, half the width of the water, the rounding of the coasts

    def at(x, y): return f"{cx + x:.2f},{cy + y:.2f}"

    top = -r * 0.06  # the crossing of the waters stands a little above the middle
    h1, h2 = top - g, top + g
    ex, ex2 = math.sqrt(R * R - h1 * h1), math.sqrt(R * R - h2 * h2)
    bottom = math.sqrt(R * R - g * g)
    asia = f"M{at(-ex + c, h1)}Q{at(-ex - c*0.3, h1)} {at(-ex + c*0.02, h1 - c)}A{R:.2f},{R:.2f} 0 0 1 {at(ex - c*0.02, h1 - c)}Q{at(ex + c*0.3, h1)} {at(ex - c, h1)}Z"

    def low(s):
        sweep = 0 if s < 0 else 1
        return (f"M{at(s*(ex2 - c), h2)}Q{at(s*(ex2 + c*0.3), h2)} {at(s*(ex2 - c*0.05), h2 + c)}A{R:.2f},{R:.2f} 0 0 {sweep} {at(s*(g + c), bottom - c*0.18)}"
                f"Q{at(s*g, bottom)} {at(s*g, bottom - c)}L{at(s*g, h2 + c)}Q{at(s*g, h2)} {at(s*(g + c), h2)}Z")

    ocean = r * 0.945
    return f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{ocean:.2f}" fill="none" stroke="currentColor" stroke-width="{r*0.09:.2f}"/><path d="{asia}{low(-1)}{low(1)}"/>'


def scaled(cx, cy, r, inner):
    """A drawing made on a circle of radius 1, brought to its place."""
    return f'<g transform="translate({cx:.2f} {cy:.2f}) scale({r:.3f})">{inner}</g>'


RING = '<circle r="0.945" fill="none" stroke="currentColor" stroke-width="0.09"/>'


def line(d, w):
    return f'<path d="{d}" fill="none" stroke="currentColor" stroke-width="{w}" stroke-linecap="butt" stroke-linejoin="miter"/>'


def dome(cx, cy, r):
    """A dome seen from the floor of the church: ribs, a window at the foot of each bay, and a medallion at the top."""
    n, parts = 12, []
    for i in range(n):
        bay = "M-0.068,-0.37L-0.172,-0.80A0.82,0.82 0 0 1 0.172,-0.80L0.068,-0.37A0.376,0.376 0 0 0 -0.068,-0.37Z"
        window = "M-0.062,-0.73V-0.6A0.062,0.062 0 0 0 0.062,-0.6V-0.73Z"
        parts.append(f'<path fill-rule="evenodd" transform="rotate({360 / n * i:g})" d="{bay}{window}"/>')
    return scaled(cx, cy, r, RING + "".join(parts) + '<circle r="0.27" fill="none" stroke="currentColor" stroke-width="0.05"/><circle r="0.13"/>')


def city(cx, cy, r):
    """A walled city with its church, the way old mosaic maps mark a town."""
    def battlement(x0, x1, y, teeth, high=0.075):
        step = (x1 - x0) / (2 * teeth - 1)
        d = f"M{x0:.3f},{y:.3f}"
        for i in range(teeth):
            a = x0 + 2 * i * step
            d += f"V{y - high:.3f}H{a + step:.3f}V{y:.3f}" + (f"H{a + 2 * step:.3f}" if i < teeth - 1 else "")
        return d
    wall = battlement(-0.33, 0.33, 0.2, 5) + "V0.56H0.13V0.4A0.13,0.13 0 0 0 -0.13,0.4V0.56H-0.33Z"
    towers = "".join(battlement(*x, -0.02, 3) + "V0.56" + f"H{x[0]}Z" + f"M{(x[0]+x[1])/2-0.035:.3f},0.13V0.29H{(x[0]+x[1])/2+0.035:.3f}V0.13Z" for x in ((-0.64, -0.385), (0.385, 0.64)))
    church = "M-0.25,0.07V-0.1H0.25V0.07ZM-0.25,-0.155A0.25,0.25 0 0 1 0.25,-0.155Z"
    cross = line("M0,-0.38V-0.7M-0.1,-0.58H0.1", 0.06)
    return scaled(cx, cy, r, RING + f'<path fill-rule="evenodd" d="{wall}{towers}"/><path d="{church}"/>' + cross)


def monogram(cx, cy, r):
    """The Greek name as a cross of letters, as on the capitals of Justinian's churches:
    I the upright, OY above, K to the left, M and E joined to the right, N and H joined below."""
    w = 0.09
    arms = line("M0,-0.34V0.72M-0.27,0H0.34", w)
    ou = f'<circle cy="-0.45" r="0.115" fill="none" stroke="currentColor" stroke-width="{w}"/>' + line("M-0.16,-0.78L0,-0.59L0.16,-0.78", w)
    k = line("M-0.66,-0.23V0.23M-0.35,-0.22L-0.62,0L-0.35,0.22", w)
    me = line("M0.33,0.23V-0.17L0.46,0.04L0.59,-0.17V0.23M0.59,-0.185H0.76M0.59,0.02H0.73M0.59,0.185H0.76", w)
    nh = line("M-0.27,0.72V0.33L0,0.68M0.27,0.3V0.72M0,0.51H0.27", w)
    return scaled(cx, cy, r, RING + arms + ou + k + me + nh)


def lockup(symbol, size=200):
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
    mark = f'<g class="mark" style="color:var(--mark,#e3bd6b)" fill="currentColor">{symbol(6 + r, cy, r)}</g>'
    full = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {h:.1f}" fill="currentColor">{mark}<path d="{name}"/><path class="sub" d="{small}"/></svg>'
    short = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {base + 8:.1f}" fill="currentColor">{mark}<path d="{name}"/></svg>'
    return full, short


out = Path(sys.argv[2])
for name, symbol in (("halo", halo), ("world", world), ("dome", dome), ("city", city), ("monogram", monogram)):
    full, short = lockup(symbol)
    (out / f"{name}.svg").write_text(full + "\n")
    (out / f"{name}-name.svg").write_text(short + "\n")
    (out / f"{name}-symbol.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g style="color:var(--mark,#e3bd6b)" fill="currentColor">{symbol(50, 50, 47)}</g></svg>\n')
