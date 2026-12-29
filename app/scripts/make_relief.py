#!/usr/bin/env python3
"""Paint the relief behind the map and cut the coastlines drawn over it.

    python3 scripts/make_relief.py WORK_DIR

Needs numpy, Pillow and shapely. WORK_DIR is a folder outside the repository. It must hold
the Natural Earth 1:10m files ne_10m_land, ne_10m_minor_islands, ne_10m_lakes and
ne_10m_rivers_lake_centerlines (.geojson, from github.com/nvkelso/natural-earth-vector).
Elevation tiles are fetched into WORK_DIR/tiles from Terrain Tiles on AWS.

Writes src/relief/*.webp, data/geography/atlas-lines.json and data/geography/world-lines.json.
Modern reservoirs are left out. To make only some of the paintings, name them after WORK_DIR.
"""
import json
import math
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import box, shape
from shapely.ops import unary_union

APP = Path(__file__).resolve().parent.parent
TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium"
# name: zoom, first column, first row, columns, rows, width of the soft edge. src/BaseMap.tsx repeats these.
# "wide" lies under the others and reaches from Britain to Aksum.
PAINTINGS = {"wide": (6, 25, 18, 19, 13, 0), "relief": (7, 66, 44, 16, 10, 240), "aegean": (9, 286, 189, 14, 8, 200),
             # "world" is only loaded by councils whose bishops came from every continent.
             "world": (4, 0, 2, 16, 10, 0)}


def elevation(work, z, x0, y0, nx, ny):
    folder = work / "tiles" / str(z)
    folder.mkdir(parents=True, exist_ok=True)

    def fetch(cell):
        path = folder / f"{cell[0]}_{cell[1]}.png"
        if not path.exists():
            path.write_bytes(urllib.request.urlopen(f"{TILES}/{z}/{cell[0]}/{cell[1]}.png", timeout=60).read())

    cells = [(x, y) for y in range(y0, y0 + ny) for x in range(x0, x0 + nx)]
    with ThreadPoolExecutor(12) as pool:
        list(pool.map(fetch, cells))
    out = np.zeros((256 * ny, 256 * nx), np.float32)
    for x, y in cells:
        a = np.asarray(Image.open(folder / f"{x}_{y}.png").convert("RGB")).astype(np.float32)
        out[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    return out


def blur(a, r):
    """Two passes of a box blur, by running sums."""
    for axis in (0, 1, 0, 1):
        padded = np.pad(a, [(r + 1, r) if k == axis else (0, 0) for k in (0, 1)], mode="edge")
        sums = np.cumsum(padded, axis=axis, dtype=np.float64)
        n = a.shape[axis]
        a = ((np.take(sums, range(2 * r + 1, 2 * r + 1 + n), axis=axis) - np.take(sums, range(n), axis=axis)) / (2 * r + 1)).astype(np.float32)
    return a


def features(work, name):
    return json.loads((work / f"ne_10m_{name}.geojson").read_text())["features"]


def land_mask(work, z, x0, y0, w, h):
    world = 256 * 2 ** z
    everywhere = w == world

    def pixel(p):
        lat = math.radians(max(-84, min(84, p[1])))
        return ((p[0] + 180) / 360 * world - x0 * 256) * 2, ((0.5 - math.asinh(math.tan(lat)) / (2 * math.pi)) * world - y0 * 256) * 2

    image = Image.new("L", (w * 2, h * 2), 0)
    draw = ImageDraw.Draw(image)
    for name, value in (("land", 255), ("minor_islands", 255), ("lakes", 0)):
        for f in features(work, name):
            g = f["geometry"]
            if not g or f["properties"].get("featurecla") == "Reservoir":
                continue
            for polygon in g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]:
                xs, ys = [p[0] for p in polygon[0]], [p[1] for p in polygon[0]]
                if not everywhere and (max(xs) < -41 or min(xs) > 69 or max(ys) < 4 or min(ys) > 63):
                    continue
                draw.polygon([pixel(p) for p in polygon[0]], fill=value)
                for hole in polygon[1:]:
                    draw.polygon([pixel(p) for p in hole], fill=255 - value)
    return np.asarray(image.resize((w, h), Image.BOX)).astype(np.float32) / 255


def ramp(values, stops):
    colours = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for _, c in stops], float)
    return np.stack([np.interp(values, [s for s, _ in stops], colours[:, i]) for i in range(3)], -1).astype(np.float32)


def noise(shape_, rng, scale):
    h, w = shape_
    rows, cols = h // scale + 2, w // scale + 2
    small = Image.fromarray(rng.standard_normal((rows, cols)).astype(np.float32))
    return np.asarray(small.resize((cols * scale, rows * scale), Image.BICUBIC))[:h, :w]


def tint(rgb):
    return np.array(rgb, np.float32)


def paint(work, name):
    z, x0, y0, nx, ny, edge = PAINTINGS[name]
    fine = z > 7
    dem = elevation(work, z, x0, y0, nx, ny)
    h, w = dem.shape
    mask = land_mask(work, z, x0, y0, w, h)
    lat = np.arctan(np.sinh(np.pi * (1 - 2 * (np.arange(h) + y0 * 256 + 0.5) / (256 * 2 ** z))))
    metres = (156543.03 * np.cos(lat) / 2 ** z)[:, None].astype(np.float32)
    land = np.maximum(dem, 0) * (mask > 0.02)

    def shade(e, azimuth, lift):
        gy, gx = np.gradient(e)
        gx, gy, a = gx / metres * lift, gy / metres * lift, math.radians(azimuth)
        return (-gx * math.sin(a) * 0.7071 + gy * math.cos(a) * 0.7071 + 0.7071) / np.sqrt(1 + gx * gx + gy * gy)

    lift = 3.0 if fine else 4.2 if z > 5 else 10.0
    light = 0.55 * shade(land, 315, lift) + 0.2 * shade(land, 270, lift) + 0.25 * shade(blur(land, 14 if fine else 5), 330, lift * 1.8) - 0.7071
    depth = blur(np.minimum(dem, 0), 14 if fine else 4)
    shore = np.clip(blur(mask, 50 if fine else 14) * 1.9, 0, 1)[..., None]
    rng = np.random.default_rng(4)
    grain = 0.6 * noise((h, w), rng, 2) + 0.4 * noise((h, w), rng, 5)
    cloud = 0.6 * noise((h, w), rng, 220) + 0.4 * noise((h, w), rng, 70)
    fibre = blur(rng.standard_normal((h, w)).astype(np.float32), 1)
    for theme in ("dark", "light"):
        if theme == "dark":
            ground = ramp(dem, [(-50, "#1b2f42"), (100, "#20364a"), (500, "#2a4155"), (1200, "#3f5262"), (2200, "#6a7075"), (3500, "#a59f8e")])
            ground = ground * (1 + np.where(light > 0, light * 1.7, light * 1.15))[..., None] + (np.clip(light, 0, 1) * 42)[..., None] * tint([1.15, 0.95, 0.6])
            sea = ramp(depth, [(-4500, "#070f19"), (-2000, "#0a1522"), (-300, "#0e1d2c"), (0, "#13293b")]) + shore * 22 * tint([0.35, 0.9, 1.15])
            texture = grain * 2.2 + cloud * 3 + fibre * 2.2
        else:
            ground = ramp(dem, [(-50, "#eadfc2"), (100, "#e9dcbb"), (500, "#e2cfa6"), (1200, "#d3b988"), (2200, "#c2a274"), (3500, "#efe6d2")])
            ground = ground * (1 + np.where(light > 0, light * 0.55, light * 0.95))[..., None]
            sea = ramp(depth, [(-4500, "#a9bdb9"), (-2000, "#b7c7c0"), (-300, "#c8d2c6"), (0, "#d6dac9")]) - shore * 20 * tint([1.1, 0.75, 0.6])
            texture = grain * 3.4 + cloud * 5.5 + fibre * 3.4
        image = Image.fromarray(np.clip(ground * mask[..., None] + sea * (1 - mask[..., None]) + texture[..., None], 0, 255).astype(np.uint8))
        if edge:
            across, down = (np.minimum(np.arange(n), np.arange(n)[::-1]) / edge for n in (w, h))
            alpha = np.clip(np.minimum(across[None], down[:, None]), 0, 1)
            image.putalpha(Image.fromarray((alpha * alpha * (3 - 2 * alpha) * 255).astype(np.uint8)))
        image.save(APP / "src" / "relief" / f"{name}-{theme}.webp", quality=(80 if theme == "dark" else 78) - (8 if name == "world" else 0), method=4)
        if name == "world":  # The small picture behind the card of the home page.
            image.convert("RGB").resize((960, 600), Image.LANCZOS).save(APP / "src" / "relief" / f"small-world-{theme}.webp", quality=70, method=6)


def cut_world_lines(work):
    """The coasts beyond the reach of atlas-lines.json, cut coarsely, for the map of the whole world."""
    area = box(-179.99, -62, 179.99, 78).difference(box(-39, 5.7, 67, 61.5))
    ground = unary_union([shape(f["geometry"]).buffer(0) for f in features(work, "land")]).intersection(area)
    coast = ground.boundary.difference(area.boundary.buffer(1e-6)).simplify(0.05)
    rows = [[[round(x, 2), round(y, 2)] for x, y in g.coords] for g in getattr(coast, "geoms", [coast]) if g.length > 1]
    (APP / "data" / "geography" / "world-lines.json").write_text(json.dumps({"coast": rows}, separators=(",", ":")))


def cut_lines(work):
    near = box(4, 28, 51, 50)
    far = box(-39, 5.7, 67, 61.5).difference(near)

    def parts(g):
        return [x for x in getattr(g, "geoms", [g]) if x.geom_type == "LineString" and not x.is_empty]

    def rounded(rows):
        return [[[round(x, 3), round(y, 3)] for x, y in row.coords] for row in rows]

    ground = [shape(f["geometry"]).buffer(0) for name in ("land", "minor_islands") for f in features(work, name)]
    rivers = [shape(f["geometry"]) for f in features(work, "rivers_lake_centerlines") if f["geometry"] and (f["properties"].get("scalerank") or 9) <= 6]
    lines = {"coast": [], "rivers": []}
    # The far lands are only seen from high up, so their lines are cut more coarsely.
    for area, fine, least in ((near, 1, 0.05), (far, 4, 0.25)):
        coast = unary_union([g.intersection(area) for g in ground if g.intersects(area)]).boundary
        coast = coast.difference(area.boundary.buffer(1e-6)).simplify(0.006 * fine)
        lines["coast"] += rounded(line for line in parts(coast) if line.length > least)
        lines["rivers"] += rounded(line for r in rivers if r.intersects(area) for line in parts(r.intersection(area).simplify(0.015 * fine)))
    (APP / "data" / "geography" / "atlas-lines.json").write_text(json.dumps(lines, separators=(",", ":")))


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    folder = Path(sys.argv[1])
    (APP / "src" / "relief").mkdir(exist_ok=True)
    wanted = sys.argv[2:] or list(PAINTINGS)
    if not sys.argv[2:]:
        cut_lines(folder)
    if "world" in wanted:
        cut_world_lines(folder)
    for painting in wanted:
        paint(folder, painting)
