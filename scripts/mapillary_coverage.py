"""How many buildings without a floor count have a usable Mapillary photo?

A photo counts for a building when it was taken within 40 m and looks towards it (the building is within
60 degrees of the camera direction), or it is a 360-degree panorama. "Recent" = taken in 2025 or 2026,
which matters for buildings that may be new.
Input:  data/raw/mapillary/images.json (scripts/fetch_mapillary.py), web/osm_todo.json, data/mapping/cambios_satelite.csv
Output: data/mapping/mapillary_cobertura.json  summary + per-building photo id, merged into the app by mapping_tasks.py
"""
import json, numpy as np, pandas as pd, geopandas as gpd
from shapely.geometry import shape
UTM = 32718
R, FOV = 40, 60
RECENT = pd.Timestamp('2025-01-01', tz='UTC')

im = pd.DataFrame(json.load(open('data/raw/mapillary/images.json')))
im['t'] = pd.to_datetime(im.t, unit='ms', utc=True)
P = gpd.GeoDataFrame(im, geometry=gpd.points_from_xy(im.lon, im.lat), crs=4326).to_crs(UTM)
print('photos', len(P), 'from', P.t.min().date(), 'to', P.t.max().date(), 'panoramas', int(P.pano.sum()))
print('by year', P.t.dt.year.value_counts().sort_index().to_dict())

todo = json.load(open('web/osm_todo.json'))
B = gpd.GeoDataFrame([{'id': f['properties']['id'], 'pr': f['properties']['pr'], 'nw': f['properties'].get('nw'),
                       'geometry': shape(f['geometry'])} for f in todo['features']], crs=4326).to_crs(UTM)
B['c'] = B.geometry.representative_point()
pairs = gpd.sjoin(P[['id', 't', 'dir', 'pano', 'geometry']].rename(columns={'id': 'pid'}),
                  gpd.GeoDataFrame(B[['id', 'geometry']], crs=UTM).assign(geometry=B.geometry.buffer(R)), predicate='within')
pairs = pairs.merge(B[['id', 'c']], on='id')
dx = pairs.c.x - pairs.geometry.x; dy = pairs.c.y - pairs.geometry.y
bearing = (np.degrees(np.arctan2(dx, dy)) + 360) % 360
off = np.abs((bearing - pairs.dir.fillna(-999) + 180) % 360 - 180)
pairs['ok'] = pairs.pano | (off <= FOV)
ok = pairs[pairs.ok]
best = ok.sort_values('t', ascending=False).drop_duplicates('id')       # most recent usable photo per building
B = B.merge(best[['id', 'pid', 't']], on='id', how='left')
B['recent'] = B.t >= RECENT

def share(g): return {'n': int(len(g)), 'con_foto': int(g.pid.notna().sum()), 'foto_reciente': int(g.recent.sum())}
out = {'radio_m': R, 'fotos': int(len(P)), 'desde': str(P.t.min().date()), 'hasta': str(P.t.max().date()),
       'por_prioridad': {str(k): share(g) for k, g in B.groupby('pr')},
       'satelite': {k: share(g) for k, g in B[B.nw.notna()].groupby('nw')},
       'edificios': {str(int(r.id)): {'foto': str(r.pid), 'fecha': str(r.t.date())} for r in B[B.pid.notna()].itertuples()}}
json.dump(out, open('data/mapping/mapillary_cobertura.json', 'w'), ensure_ascii=False)
print(json.dumps({k: v for k, v in out.items() if k != 'edificios'}, ensure_ascii=False, indent=1))
