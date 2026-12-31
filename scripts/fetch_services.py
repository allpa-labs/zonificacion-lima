#!/usr/bin/env python3
"""Schools and the sea for the 3D neighbourhood, from Overture Maps -> app/public/data/city/services.json

    python scripts/fetch_services.py

Schools: the school grounds drawn on OpenStreetMap. Two within 120 m with a word of their name in common are one. Overture's
places add hundreds of academies and duplicates, so they are left out; some small schools are missing, and the page says so. Sea: the ocean polygon, cut to the city's box. Distances in metres on the grid of city/index.json.
"""
import concurrent.futures as cf
import json
import math
import re
import unicodedata
from pathlib import Path

import pyarrow as pa
from shapely import wkb, box
from shapely.ops import unary_union

import fetch_overture as ov

ROOT = Path(__file__).resolve().parents[1]
CITY = ROOT / 'app/public/data/city'
AREAS = {'school', 'kindergarten'}
PLAIN = {'colegio', 'escuela', 'institucion', 'educativa', 'educativo', 'centro', 'nido', 'cuna', 'jardin', 'i', 'e', 'ie', 'iei', 'inicial', 'de', 'del', 'la', 'el', 'los', 'las', 'san', 'santa', 'school', 'lima', 'peru', 'sede'}


def words(name):
    s = unicodedata.normalize('NFD', name.lower())
    return set(re.findall(r'[a-z0-9]+', ''.join(c for c in s if not unicodedata.combining(c)))) - PLAIN


def layer(release, theme, kind, columns):
    files = [f for f in ov.listing(f'{release}theme={theme}/type={kind}/') if f[0].endswith('.parquet')]
    with cf.ThreadPoolExecutor(24) as pool:
        hits = [h for found in pool.map(lambda f: list(ov.groups(f)), files) for h in found]
    with cf.ThreadPoolExecutor(6) as pool:
        return pa.concat_tables(list(pool.map(lambda h: ov.rows(h, columns), hits)), promote_options='permissive').to_pylist()


def main():
    release = sorted(ov.listing('release/', folders=True))[-1]
    ix = json.loads((CITY / 'index.json').read_text())
    (ox, oy), (kx, ky) = ix['origin'], ix['scale']
    m = lambda p: ((p.x - ox) * kx, (p.y - oy) * ky)
    found = []                     # x, y, name
    for r in layer(release, 'base', 'land_use', ['id', 'class', 'names', 'bbox', 'geometry']):
        if r['class'] in AREAS:
            found.append([*m(wkb.loads(r['geometry']).representative_point()), (r['names'] or {}).get('primary') or ''])
    keep = []
    for f in found:
        w = words(f[2])
        if not any(math.hypot(f[0] - k[0], f[1] - k[1]) < 120 and (not w or not words(k[2]) or w & words(k[2])) for k in keep):
            keep.append(f)
    b = ov.BOX
    sea = [wkb.loads(r['geometry']) for r in layer(release, 'base', 'water', ['id', 'subtype', 'class', 'bbox', 'geometry']) if r['subtype'] == 'ocean']
    sea = unary_union([g.buffer(0) for g in sea if 'Polygon' in g.geom_type]).intersection(box(*b)) if sea else None
    rings = [[round(v) for x, y in p.exterior.coords[:-1] for v in ((x - ox) * kx, (y - oy) * ky)] for p in getattr(sea, 'geoms', [sea]) if sea is not None and p.geom_type == 'Polygon' and p.area > 1e-7]
    out = dict(release=release.strip('/').split('/')[-1], schools=[[round(x), round(y), n] for x, y, n in sorted(keep)], sea=rings)
    (CITY / 'services.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
    print(release, len(found), 'schools found,', len(keep), 'kept;', len(rings), 'pieces of sea')


if __name__ == '__main__':
    main()
