"""Pick, for every OSM building in the three districts, the best Mapillary street photo to count its floors.

A photo is usable for a building when it was taken within 40 m and looks towards it (the building is within
60 degrees of the camera direction), or it is a 360-degree panorama. Among usable photos we rank by a
score: recent, facing the building squarely, 12-35 m away (close enough to see it, far enough to see the top)
and with a good Mapillary quality score (blur, obstructions). Quality scores are fetched for each building's
6 best candidates by geometry and cached in data/raw/mapillary/quality.json.
"Recent" = taken in 2025 or 2026, which matters for buildings that may be new.

Input:  data/raw/mapillary/images.json (scripts/fetch_mapillary.py), data/raw/osm/buildings.json
Output: data/mapping/mapillary_cobertura.json
          {"edificios": {osm_id: [photo_id, "YYYY-MM", optional panorama x]}, summary fields}
        merged into the app by scripts/build_app_data.py and scripts/mapping_tasks.py.
Mapillary photos are CC BY-SA 4.0 and may be used to map in OpenStreetMap.
"""
import json, re, sys
import numpy as np, pandas as pd, geopandas as gpd
from shapely.geometry import Polygon
sys.path.insert(0, 'scripts')
from engine import S, UTM

R, FOV = 40, 60
RECENT = pd.Timestamp('2025-01-01', tz='UTC')
STUDY = {'MAGDALENA DEL MAR', 'JESUS MARIA', 'SAN ISIDRO'}

d = gpd.read_file(S + 'distritos_lima.geojson').to_crs(UTM)
area = d[d.NOMBDIST.isin(STUDY)].union_all()
num = lambda v: float(re.match(r'[\d.]+', v).group()) if v and re.match(r'[\d.]+', v) else None
rows = []
for e in json.load(open('data/raw/osm/buildings.json'))['elements']:
    t = e.get('tags', {})
    if e['type'] == 'way' and t.get('building') and len(e.get('geometry', [])) > 3:
        g = Polygon([(q['lon'], q['lat']) for q in e['geometry']]).buffer(0)
        rows.append({'id': e['id'], 'tagged': bool(num(t.get('building:levels')) or num(t.get('height'))), 'geometry': g})
B = gpd.GeoDataFrame(rows, crs=4326).to_crs(UTM)
B = B[B.representative_point().within(area)].copy()
B['c'] = B.geometry.representative_point()

im = pd.DataFrame(json.load(open('data/raw/mapillary/images.json')))
im['t'] = pd.to_datetime(im.t, unit='ms', utc=True)
P = gpd.GeoDataFrame(im, geometry=gpd.points_from_xy(im.lon, im.lat), crs=4326).to_crs(UTM)
P = P[P.within(area.buffer(R))]
print('photos', len(P), P.t.min().date(), '→', P.t.max().date(), 'panoramas', int(P.pano.sum()))

pairs = gpd.sjoin(P[['id', 't', 'dir', 'pano', 'geometry']].rename(columns={'id': 'pid'}),
                  gpd.GeoDataFrame(B[['id']], geometry=B.geometry.buffer(R), crs=UTM), predicate='within')
pairs = pairs.merge(B[['id', 'c']], on='id')
dx, dy = pairs.c.x - pairs.geometry.x, pairs.c.y - pairs.geometry.y
bearing = (np.degrees(np.arctan2(dx, dy)) + 360) % 360
off = np.abs((bearing - pairs.dir.fillna(-999) + 180) % 360 - 180)
ok = pairs[pairs.pano | (off <= FOV)].copy()
ok['month'] = ok.t.dt.strftime('%Y-%m')
# for panoramas: where the building sits in the 360 image (0-1, 0.5 = camera direction), so the viewer opens facing it
ok['px'] = np.where(ok.pano & ok.dir.notna(), ((0.5 + ((bearing - ok.dir.fillna(0)) % 360) / 360) % 1).round(3)[ok.index], np.nan)
dist = np.hypot(dx, dy)[ok.index]
ok['geo'] = ((ok.t.dt.year - 2015).clip(0, 11) / 11
             + np.where(ok.pano, 0.5, 1 - off[ok.index] / FOV)
             + 0.5 * np.where((dist >= 12) & (dist <= 35), 1, np.where(dist < 12, dist / 12, 1 - (dist - 35) / 10)))
cand = ok.sort_values('geo', ascending=False).groupby('id').head(6)

# Mapillary quality score for the candidates (cached)
import os, time, requests
from concurrent.futures import ThreadPoolExecutor
QF = 'data/raw/mapillary/quality.json'
Q = json.load(open(QF)) if os.path.exists(QF) else {}
need = sorted(set(cand.pid.astype(str)) - set(Q))
tok = os.environ.get('MAPILLARY_TOKEN'); H = {'Authorization': f'OAuth {tok}'} if tok else {}
def fetch(ids):
    for k in range(4):
        try:
            r = requests.get('https://graph.mapillary.com/', headers=H, timeout=90, params={'ids': ','.join(ids), 'fields': 'id,quality_score'})
            if r.status_code == 200: return {i: v.get('quality_score') for i, v in r.json().items()}
        except requests.RequestException: pass
        time.sleep(2 ** k)
    return {}
chunks = [need[i:i + 50] for i in range(0, len(need), 50)]
with ThreadPoolExecutor(6) as ex:
    for n, res in enumerate(ex.map(fetch, chunks), 1):
        Q.update(res)
        if n % 50 == 0 or n == len(chunks): json.dump(Q, open(QF, 'w')); print(f'quality {n}/{len(chunks)}', flush=True)
cand = cand.assign(q=cand.pid.astype(str).map(Q).astype(float))
cand['score'] = cand.geo + 1.5 * cand.q.fillna(0.4)
best = cand.sort_values('score', ascending=False).drop_duplicates('id')
B = B.merge(best[['id', 'pid', 't', 'month', 'px']], on='id', how='left')
B['recent'] = B.t >= RECENT

def share(g): return {'n': int(len(g)), 'con_foto': int(g.pid.notna().sum()), 'foto_reciente': int(g.recent.sum())}
out = {'radio_m': R, 'fotos': int(len(P)), 'desde': str(P.t.min().date()), 'hasta': str(P.t.max().date()),
       'sin_pisos': share(B[~B.tagged]), 'con_pisos': share(B[B.tagged]),
       'edificios': {str(int(r.id)): [str(r.pid), r.month] + ([float(r.px)] if r.px == r.px else []) for r in B[B.pid.notna()].itertuples()}}
json.dump(out, open('data/mapping/mapillary_cobertura.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps({k: v for k, v in out.items() if k != 'edificios'}, ensure_ascii=False))
