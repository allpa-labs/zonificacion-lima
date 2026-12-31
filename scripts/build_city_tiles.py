#!/usr/bin/env python3
"""Cut the city into square tiles that the 3D neighbourhood loads one by one.

    python scripts/fetch_overture.py        # once: footprints, streets and green areas -> data/raw/overture/
    python scripts/build_city_tiles.py      # -> app/public/data/city/index.json and app/public/data/city/t/<x>_<y>.json
    cd app && npm run city                  # sun, floors and street loads, today and at what zoning allows

Adding a district changes no code: it needs its zoning in data.json, and a wider box in fetch_overture.py.
The tile format is documented, and typed, in app/src/city/types.ts.
"""
import argparse
import collections
import datetime
import json
import math
import shutil
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq
from shapely import STRtree, transform, wkb
from shapely.geometry import box, shape
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / 'app/public/data'
OUT = APP / 'city'
VERSION = 1
ORIGIN = (-77.05, -12.09)          # of the metre grid shared by every tile
TILE = 200                         # m
MARGIN = 120                       # m of context kept around the districts, so shadows from next door still fall
FLOOR = 3                          # m per floor, as in the ordinances
KX, KY = 111320 * math.cos(math.radians(ORIGIN[1])), 110600
ROADS = {'primary', 'secondary', 'tertiary', 'residential', 'living_street', 'unclassified', 'service', 'pedestrian', 'footway', 'cycleway', 'steps', 'trunk', 'motorway'}
GREEN = {'grass', 'park', 'garden', 'pitch', 'plaza', 'golf_course', 'cemetery'}


def metres(g):
    return transform(g, lambda a: np.column_stack([(a[:, 0] - ORIGIN[0]) * KX, (a[:, 1] - ORIGIN[1]) * KY]))


def one_way(r):
    """1 where cars may only drive a segment the way it is drawn, -1 where only the other way, 0 where both."""
    for a in r.get('access_restrictions') or []:
        when = a.get('when') or {}
        if a['access_type'] == 'denied' and when.get('heading') and not (when.get('mode') or when.get('using') or when.get('during') or when.get('vehicle')):
            return 1 if when['heading'] == 'backward' else -1
    return 0


def streets(segments, area):
    """Every street inside `area` in metres, as (class, name, one-way, line). One-way streets are drawn the way cars drive."""
    for r in segments:
        if r['subtype'] != 'road' or r['class'] not in ROADS:
            continue
        g = metres(wkb.loads(r['geometry']))
        if g.intersects(area):
            way = one_way(r)
            yield r['class'], (r['names'] or {}).get('primary'), way != 0, g.reverse() if way < 0 else g


def polygons(g, smallest=4):
    g = g.buffer(0)
    return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > smallest]


def lines(g):
    return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'LineString' and p.length > 1]


class Tiles:
    """Collects items per tile. Coordinates are whole decimetres from the tile's south-west corner."""

    def __init__(self):
        self.t = collections.defaultdict(lambda: dict(b=[], r=[], g=[], z=[], t=[]))

    @staticmethod
    def key(x, y):
        return math.floor(x / TILE), math.floor(y / TILE)

    @staticmethod
    def flat(k, coords):
        return [v for x, y in coords for v in (round((x - k[0] * TILE) * 10), round((y - k[1] * TILE) * 10))]

    def ring(self, k, poly):
        """Outer ring counter-clockwise, holes clockwise, last point not repeated."""
        p = orient(poly, 1)
        out = dict(r=self.flat(k, p.exterior.coords[:-1]))
        if p.interiors:
            out['i'] = [self.flat(k, h.coords[:-1]) for h in p.interiors]
        return out

    def cut(self, g):
        """The tiles a shape touches, with the part of it inside each."""
        x0, y0, x1, y1 = g.bounds
        for i in range(math.floor(x0 / TILE), math.floor(x1 / TILE) + 1):
            for j in range(math.floor(y0 / TILE), math.floor(y1 / TILE) + 1):
                cell = box(i * TILE, j * TILE, (i + 1) * TILE, (j + 1) * TILE)
                if g.intersects(cell):
                    yield (i, j), g.intersection(cell)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--overture', type=Path, default=ROOT / 'data/raw/overture')
    raw = ap.parse_args().overture
    read = lambda name: pq.read_table(raw / f'ov_{name}.parquet').to_pylist()
    data = json.loads((APP / 'data.json').read_text())
    todo = json.loads((APP / 'osm_todo.json').read_text())
    est = json.loads((APP / 'heights_est.json').read_text())

    zones = [(metres(shape(f['geometry'])).buffer(0), f['properties']) for f in data['zoning']['features']]
    plan = [(metres(shape(f['geometry'])).buffer(0), f['properties']['tb']) for f in data['plan']['features'] if f['properties'].get('tb')]
    ztree, ptree = STRtree([z[0] for z in zones]), STRtree([p[0] for p in plan])
    study = unary_union([z[0].buffer(12) for z in zones])
    area = study.buffer(MARGIN)

    def rule(pt):
        """Zone, floors on an ordinary lot, most floors any lot reaches. The height plan wins over the table."""
        z = next((zones[i][1] for i in ztree.query(pt, 'within')), None)
        if not z:
            return None, None, None
        tb = next((plan[i][1] for i in ptree.query(pt, 'within')), z.get('tb'))
        return z, tb, max(z.get('tm') or 0, tb or 0) or None

    T, own, how = Tiles(), [], collections.Counter()

    def building(g, floors, height):
        for q in polygons(g):
            q = q.simplify(.25)
            c = q.representative_point()
            if q.geom_type != 'Polygon' or not area.contains(c):
                continue
            z, tb, tm = rule(c)
            k = T.key(c.x, c.y)
            s = 0 if floors else 1 if height else 2
            b = dict(T.ring(k, q), s=s, h=round((height or 2 * FLOOR) * 10))
            if z:
                b['z'] = z['z']
                if tb: b['tb'] = tb
                if tm and tm != tb: b['tm'] = tm
            T.t[k]['b'].append(b)
            own.append(q)
            how[s] += 1

    for fc in (data['osm'], todo):
        for f in fc['features']:
            p = f['properties']
            floors = p.get('lv') or None
            building(metres(shape(f['geometry'])), floors, floors * FLOOR if floors else est.get(str(p['id'])))
    # footprints that OpenStreetMap does not have yet; a quarter of overlap means it does
    tree, known = STRtree(list(own)), list(own)
    for r in read('building'):
        g = metres(wkb.loads(r['geometry'])).buffer(0)
        if g.is_empty or not area.contains(g.representative_point()):
            continue
        if sum(known[i].intersection(g).area for i in tree.query(g)) <= .25 * g.area:
            building(g, None, None)

    for c, name, way, g in streets(read('segment'), area):
        for k, part in T.cut(g.intersection(area)):
            for l in lines(part):
                T.t[k]['r'].append(dict(c=c, p=T.flat(k, l.coords), **({'n': name} if name else {}), **({'o': 1} if way else {})))
    for r in read('land_use'):
        g = metres(wkb.loads(r['geometry']))
        if r['class'] in GREEN and g.geom_type in ('Polygon', 'MultiPolygon') and g.intersects(area):
            for k, part in T.cut(g.buffer(0).intersection(area)):
                T.t[k]['g'] += [dict(T.ring(k, q.simplify(.2)), k=r['class']) for q in polygons(part)]
    for r in read('land'):
        if r['class'] == 'tree':
            p = metres(wkb.loads(r['geometry']))
            if p.geom_type == 'Point' and area.contains(p):
                k = T.key(p.x, p.y)
                T.t[k]['t'] += T.flat(k, [(p.x, p.y)])
    for g, p in zones:
        for k, part in T.cut(g):
            T.t[k]['z'] += [dict(T.ring(k, q.simplify(.3)), z=p['z'], d=p['d'], **{a: p[a] for a in ('tb', 'tm') if p.get(a)}) for q in polygons(part)]

    shutil.rmtree(OUT / 't', ignore_errors=True)
    (OUT / 't').mkdir(parents=True)
    dump = lambda o: json.dumps(o, separators=(',', ':'), ensure_ascii=False)
    index = dict(v=VERSION, origin=ORIGIN, scale=[KX, KY], size=TILE, built=datetime.date.today().isoformat(),
                 districts={}, how=dict(counted=how[0], estimated=how[1], unknown=how[2]), tiles=[])
    for d in sorted({p['d'] for _, p in zones}):
        x0, y0, x1, y1 = unary_union([g for g, p in zones if p['d'] == d]).bounds
        index['districts'][d] = [round(v) for v in (x0, y0, x1, y1)]
    for k, t in sorted(T.t.items()):
        # a stable order, so an unchanged tile is an unchanged file
        for part in ('b', 'r', 'g', 'z'):
            t[part].sort(key=lambda o: (o.get('r') or o.get('p'))[:4])
        (OUT / 't' / f'{k[0]}_{k[1]}.json').write_text(dump(t))
        index['tiles'].append([*k, len(t['b'])])
    (OUT / 'index.json').write_text(dump(index))
    size = sum(f.stat().st_size for f in (OUT / 't').iterdir())
    print(len(T.t), 'tiles', round(size / 1e6, 1), 'MB', dict(how))


if __name__ == '__main__':
    main()
