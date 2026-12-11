"""House numbers for the street search: OSM buildings tagged addr:street + addr:housenumber.

Reads data/raw/osm/buildings.json (written by scripts/osm_buildings.py; no download here) and writes
app/public/data/addresses.json: one point inside each building outline, so "salaverry 2431" can zoom to the block.
Data © OpenStreetMap contributors (ODbL).
"""
import json
import re

from shapely.geometry import Polygon

B = json.load(open('data/raw/osm/buildings.json'))['elements']
streets, items = [], []
for e in B:
    t = e.get('tags', {})
    s, n = t.get('addr:street'), t.get('addr:housenumber')
    if e['type'] != 'way' or not s or not n or len(e.get('geometry', [])) < 4:
        continue
    num = re.match(r'\s*(\d+)', n)
    if not num:
        continue
    poly = Polygon([(p['lon'], p['lat']) for p in e['geometry']])
    if not poly.is_valid:
        poly = poly.buffer(0)
    p = poly.representative_point()  # always inside the outline, unlike the centroid of an L-shaped building
    if s not in streets:
        streets.append(s)
    items.append([streets.index(s), int(num.group(1)), round(p.x, 6), round(p.y, 6), e['id']])
items.sort()
json.dump({'src': '© OpenStreetMap (ODbL): addr:street y addr:housenumber de edificios',
           'streets': streets, 'items': items}, open('app/public/data/addresses.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(items), 'addresses on', len(streets), 'streets')
