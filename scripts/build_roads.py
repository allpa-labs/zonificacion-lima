#!/usr/bin/env python3
"""Streets for the traffic layers: which way cars may drive each one.

    python scripts/fetch_overture.py     # once
    python scripts/build_roads.py        # -> app/public/data/roads.json, and one-way marks on the streets of the 3D tiles
    cd app && npm run city               # homes behind every street

Only the streets of the tiles are written: buildings and rules stay as build_city_tiles.py left them.
© OpenStreetMap contributors, ODbL, by way of Overture Maps.
"""
import argparse
import collections
import json
from pathlib import Path

import pyarrow.parquet as pq
from shapely.geometry import shape
from shapely.ops import unary_union

from build_city_tiles import APP, KX, KY, MARGIN, ORIGIN, OUT, ROOT, Tiles, lines, metres, streets

DRIVE = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'living_street', 'unclassified', 'service'}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--overture', type=Path, default=ROOT / 'data/raw/overture')
    segments = pq.read_table(ap.parse_args().overture / 'ov_segment.parquet').to_pylist()
    data = json.loads((APP / 'data.json').read_text())
    area = unary_union([metres(shape(f['geometry'])).buffer(0).buffer(12) for f in data['zoning']['features']]).buffer(MARGIN)
    T, roads = Tiles(), []
    for c, name, way, g in streets(segments, area):
        inside = g.intersection(area)
        for k, part in T.cut(inside):
            for l in lines(part):
                T.t[k]['r'].append(dict(c=c, p=T.flat(k, l.coords), **({'n': name} if name else {}), **({'o': 1} if way else {})))
        if c in DRIVE:
            for l in lines(inside):
                roads.append(dict(c=c, p=[round(v * 10) for xy in l.coords for v in xy], **({'n': name} if name else {}), **({'o': 1} if way else {})))
    same = collections.Counter()
    for f in sorted((OUT / 't').glob('*.json')):
        k = tuple(int(v) for v in f.stem.split('_'))
        tile = json.loads(f.read_text())
        new = T.t[k]['r']
        same[[{**s, 'o': 0} for s in new] == [{**s, 'o': 0} for s in tile['r']]] += 1
        tile['r'] = new
        f.write_text(json.dumps(tile, ensure_ascii=False, separators=(',', ':')))
    (APP / 'roads.json').write_text(json.dumps(dict(origin=ORIGIN, scale=[KX, KY], roads=roads), ensure_ascii=False, separators=(',', ':')))
    print(len(roads), 'streets for cars,', sum('o' in r for r in roads), 'one-way; tiles with the same streets as before:', same[True], 'of', sum(same.values()))


if __name__ == '__main__':
    main()
