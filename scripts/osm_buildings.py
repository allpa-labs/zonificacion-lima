"""Pull OSM buildings and named streets for the study districts via Overpass.

Data © OpenStreetMap contributors, ODbL. Usage: python scripts/osm_buildings.py [buildings|streets|all]
"""
import json, sys, urllib.request, urllib.parse, pathlib
import geopandas as gpd
S = 'data/study/'
MIRROR = 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'  # overpass-api.de also works when it is not overloaded
d = gpd.read_file(S + 'distritos_lima.geojson').to_crs(4326)
a = d[d.NOMBDIST.isin(['SAN ISIDRO', 'JESUS MARIA', 'MAGDALENA DEL MAR'])].total_bounds
pathlib.Path('data/raw/osm').mkdir(parents=True, exist_ok=True)

def pull(q, out):
    req = urllib.request.Request(MIRROR, data=urllib.parse.urlencode({'data': q}).encode(), headers={'User-Agent': 'lima-zoning/0.1'})
    js = json.load(urllib.request.urlopen(req, timeout=400))
    json.dump(js, open(out, 'w'))
    print(out, len(js['elements']), 'elements')

what = sys.argv[1] if len(sys.argv) > 1 else 'all'
if what in ('buildings', 'all'):
    bb = f'{a[1]:.5f},{a[0]:.5f},{a[3]:.5f},{a[2]:.5f}'
    pull(f"""[out:json][timeout:180];
(way["building"]({bb});relation["building"]({bb});way["building:part"]({bb});way["landuse"="construction"]({bb}););
out tags geom;""", 'data/raw/osm/buildings.json')
if what in ('streets', 'all'):
    p = 0.01  # streets reach past the district edges (boundary avenues)
    bb = f'{a[1]-p:.5f},{a[0]-p:.5f},{a[3]+p:.5f},{a[2]+p:.5f}'
    pull(f"""[out:json][timeout:180];
way["highway"]({bb});
out tags geom;""", 'data/raw/osm/streets.json')
