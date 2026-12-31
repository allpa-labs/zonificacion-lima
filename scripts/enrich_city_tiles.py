#!/usr/bin/env python3
"""Second step of the 3D city: give every building without counted floors a height estimated from satellite images,
and tell the page which OpenStreetMap building it is and which street photo shows it.

    python scripts/build_city_tiles.py      # first: geometry and rules
    python scripts/enrich_city_tiles.py     # this: heights, ids and photos, written into the same tiles
    cd app && npm run city                  # then: sun, floors and street loads on the new heights

Heights: Google Open Buildings 2.5D Temporal, year 2023 (CC BY 4.0). The raster has a pixel every 0.5 m but resolves about
4 m, and its heights stop at 100 m. A building takes the median of the pixels inside its outline, which was the best of six
readings against floors counted on OpenStreetMap (--check prints that test; results in notes/data_check.md). Where the raster
has nothing, the older 3D-GloBFP estimate stays; where neither has, the height stays unknown. Counted floors are never touched.
The same estimates go to heights_est.json, which the main map draws.

The satellite sees tall buildings too low, so its number is not trusted there: `q` marks the buildings whose upper tenth
reaches 8 floors, to be counted from the street first. Safe to run twice.
"""
import argparse
import collections
import json
from pathlib import Path

import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.windows import from_bounds
from shapely import STRtree, transform
from shapely.geometry import Polygon, shape
from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / 'app/public/data'
CITY = APP / 'city'
PHOTOS = ROOT / 'data/mapping/mapillary_cobertura.json'
RASTER = 'https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/9105c_2023_06_30/tile_6hPXQKPdXqM.tif'
CACHE = ROOT / 'data/raw/heights/google_2023.tif'
BAND = 2                 # building height, metres
FLOOR = 3                # m per floor, as in the ordinances
TALL = 8 * FLOOR
SEEN = 1.0               # m: a footprint that stays below this was empty ground in 2023, or was missed
UTM = Transformer.from_crs(4326, 32718, always_xy=True)
utm = lambda g: transform(g, lambda a: np.column_stack(UTM.transform(a[:, 0], a[:, 1])))


class Heights:
    def __init__(self, bounds):
        if not CACHE.exists():
            CACHE.parent.mkdir(parents=True, exist_ok=True)
            with rasterio.open(f'/vsicurl/{RASTER}') as r:
                b = r.bounds
                if not (b.left <= bounds[0] and b.bottom <= bounds[1] and b.right >= bounds[2] and b.top >= bounds[3]):
                    raise SystemExit('The city reaches beyond this raster: find the next one in the dataset manifest.')
                w = from_bounds(*bounds, r.transform).round_offsets().round_lengths()
                a = r.read(BAND, window=w)
                meta = dict(driver='GTiff', width=a.shape[1], height=a.shape[0], count=1, dtype=a.dtype, crs=r.crs, transform=r.window_transform(w), nodata=r.nodata, compress='deflate', tiled=True)
            with rasterio.open(CACHE, 'w', **meta) as o:
                o.write(a, 1)
        with rasterio.open(CACHE) as r:
            self.a, self.t = r.read(1), r.transform

    def under(self, g):
        """Heights of the pixels inside an outline, or None where there are too few to say anything."""
        x0, y0, x1, y1 = g.bounds
        px = self.t.a
        c, r = max(0, int((x0 - self.t.c) / px)), max(0, int((self.t.f - y1) / px))
        a = self.a[r:r + int((y1 - y0) / px) + 2, c:c + int((x1 - x0) / px) + 2]
        if not a.size:
            return None
        v = a[rasterize([(g, 1)], out_shape=a.shape, transform=self.t * self.t.translation(c, r)) == 1]
        v = v[v >= 0]
        return v if v.size > 8 else None


def check(counted, H):
    """How the estimate compares with floors counted on OpenStreetMap, by height."""
    rows = [(lv, np.median(v) / FLOOR, np.percentile(v, 90)) for g, lv in counted if g.area >= 40 and (v := H.under(g)) is not None]
    lv, est, top = map(np.array, zip(*rows))
    est = np.maximum(1, np.round(est))
    print(f'{len(rows)} buildings with counted floors')
    for a, b in ((1, 3), (4, 5), (6, 8), (9, 12), (13, 20), (21, 99), (1, 99)):
        k = (lv >= a) & (lv <= b)
        e = est[k] - lv[k]
        print(f'  {a:>2}-{b:<2} floors: n={k.sum():<4} median estimate {np.median(est[k]):4.0f}   within 1: {np.mean(abs(e) <= 1):.0%}   within 2: {np.mean(abs(e) <= 2):.0%}   mean error {abs(e).mean():.1f}')
    tall, flag = lv >= 8, top >= TALL
    print(f'  marked to count first: {(tall & flag).sum()} of {tall.sum()} buildings of 8 floors or more, and {(~tall & flag).sum()} of {(~tall).sum()} lower ones')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--check', action='store_true', help='only compare the estimate with counted floors')
    only_check = ap.parse_args().check
    ix = json.loads((CITY / 'index.json').read_text())
    size, (ox, oy), (kx, ky) = ix['size'], ix['origin'], ix['scale']
    osm = [(shape(f['geometry']).buffer(0), f['properties']) for fc in (json.loads((APP / 'data.json').read_text())['osm'], json.loads((APP / 'osm_todo.json').read_text())) for f in fc['features']]
    xs, ys = [t[0] for t in ix['tiles']], [t[1] for t in ix['tiles']]
    a, b = UTM.transform(ox + min(xs) * size / kx, oy + min(ys) * size / ky), UTM.transform(ox + (max(xs) + 1) * size / kx, oy + (max(ys) + 1) * size / ky)
    H = Heights((a[0] - 60, a[1] - 60, b[0] + 60, b[1] + 60))
    if only_check:
        return check([(utm(g), p['lv']) for g, p in osm if p.get('lv')], H)

    tree, photos = STRtree([g for g, _ in osm]), json.loads(PHOTOS.read_text())['edificios']
    old = json.loads((APP / 'heights_est.json').read_text())
    # the main map draws the same estimates, by OpenStreetMap id
    for g, p in osm:
        v = None if p.get('lv') else H.under(utm(g))
        if v is not None and v.max() >= SEEN:
            old[str(p['id'])] = max(FLOOR, round(float(np.median(v)), 1))
    (APP / 'heights_est.json').write_text(json.dumps(old, separators=(',', ':')))
    how, first, seen, linked = collections.Counter(), 0, 0, 0
    for x, y, _ in ix['tiles']:
        path = CITY / 't' / f'{x}_{y}.json'
        t = json.loads(path.read_text())
        ring = lambda r: [(ox + (x * size + r[i] / 10) / kx, oy + (y * size + r[i + 1] / 10) / ky) for i in range(0, len(r), 2)]
        for b in t['b']:
            for k in ('o', 'p', 'q'):
                b.pop(k, None)
            g = Polygon(ring(b['r']), [ring(i) for i in b.get('i', [])]).buffer(0)
            c = g.representative_point()
            hit = next((osm[i][1] for i in tree.query(c, 'within')), None)
            if hit:
                b['o'] = hit['id']
                linked += 1
                if str(hit['id']) in photos:
                    b['p'] = photos[str(hit['id'])]
                    seen += 1
            if b['s'] != 0:
                v, was = H.under(utm(g)), old.get(str(hit['id'])) if hit else None
                if v is not None and v.max() >= SEEN:
                    b['s'], b['h'] = 1, max(FLOOR * 10, round(float(np.median(v)) * 10))
                    if np.percentile(v, 90) >= TALL:
                        b['q'] = 1
                        first += 1
                elif was:
                    b['s'], b['h'] = 1, max(FLOOR * 10, round(was * 10))
                else:
                    b['s'], b['h'] = 2, 2 * FLOOR * 10
            how[b['s']] += 1
        path.write_text(json.dumps(t, separators=(',', ':'), ensure_ascii=False))
    ix['how'] = dict(counted=how[0], estimated=how[1], unknown=how[2])
    (CITY / 'index.json').write_text(json.dumps(ix, separators=(',', ':'), ensure_ascii=False))
    print(ix['how'], '|', first, 'to count first |', linked, 'on OpenStreetMap |', seen, 'with a street photo')


if __name__ == '__main__':
    main()
