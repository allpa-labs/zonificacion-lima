"""Rank OSM buildings that lack a floor count so volunteers know where to look first.

Writes:
  app/public/data/osm_todo.json            buildings without a floor count, with priority (lazy-loaded by the app)
  data/mapping/summary.json      per-district progress and priority streets (merged into app/public/data/data.json)
  data/mapping/maproulette_pisos.geojson   one task per priority-1/2 building, for a MapRoulette challenge
  data/mapping/calles_prioritarias.csv

The satellite estimate (3D-GloBFP, 2020) is used ONLY to rank buildings. It is never written to any output,
so nobody can copy it into OSM by mistake.
"""
import json, re, sys
import geopandas as gpd, pandas as pd, numpy as np
from shapely.geometry import Polygon, LineString
sys.path.insert(0, 'scripts')
from engine import load_assigned, UTM, S

STUDY = {'MAGDALENA DEL MAR': 'Magdalena del Mar', 'JESUS MARIA': 'Jesús María', 'SAN ISIDRO': 'San Isidro'}
d0 = gpd.read_file(S + 'distritos_lima.geojson').to_crs(UTM)
d0 = d0[d0.NOMBDIST.isin(STUDY)][['NOMBDIST', 'geometry']]
d0['d'] = d0.NOMBDIST.map(STUDY)
num = lambda v: float(re.match(r'[\d.]+', v).group()) if v and re.match(r'[\d.]+', v) else None
raw = json.load(open('data/raw/osm/buildings.json'))
snap = raw.get('osm3s', {}).get('timestamp_osm_base', '')[:10]
rows = []
for e in raw['elements']:
    t = e.get('tags', {})
    if e['type'] != 'way' or len(e.get('geometry', [])) < 4 or not t.get('building'): continue
    lv = num(t.get('building:levels')) or (num(t.get('height')) and round(num(t.get('height')) / 3))
    try: g = Polygon([(q['lon'], q['lat']) for q in e['geometry']])
    except Exception: continue
    if not g.is_valid: g = g.buffer(0)
    rows.append({'id': e['id'], 'tagged': bool(lv), 'b': t.get('building'), 'name': t.get('name'), 'geometry': g})
b = gpd.GeoDataFrame(rows, crs=4326).to_crs(UTM)
b['pt'] = b.representative_point()
b = gpd.GeoDataFrame(b, geometry='pt').sjoin(d0[['d', 'geometry']], predicate='within').drop(columns='index_right').set_geometry('geometry')
b['area'] = b.area.round()
print('buildings in districts', len(b), 'tagged', int(b.tagged.sum()))

# zoning allowance at the building (max of base floors where known)
z, *_ = load_assigned(clip=d0.union_all().buffer(50))
zz = z[['tbase', 'geometry']].rename(columns={'tbase': 'tb'})
j = gpd.GeoDataFrame(b[['id']], geometry=b.pt, crs=UTM).sjoin(zz, predicate='within')
b = b.merge(j.groupby('id').tb.max().rename('tb'), on='id', how='left')

# satellite estimate, for ranking only
g = gpd.read_file('data/raw/heights/globfp_lima_moderna.gpkg').to_crs(UTM)
x = gpd.overlay(b[~b.tagged][['id', 'geometry']], g[['Height', 'geometry']], how='intersection', keep_geom_type=True)
x['a'] = x.area
est = x.groupby('id').apply(lambda d: np.average(d.Height, weights=d.a), include_groups=False).rename('h_est')
b = b.merge(est, on='id', how='left')

skip = {'roof', 'construction', 'garage', 'garages', 'shed', 'kiosk', 'hut', 'carport', 'ruins'}
u = b[~b.tagged & ~b.b.isin(skip) & (b.area >= 40)].copy()
p1 = (u.h_est >= 15) | ((u.area >= 600) & (u.tb >= 8))
p2 = (u.h_est >= 10) | (u.area >= 400) | ((u.area >= 200) & (u.tb >= 6))
u['pr'] = np.where(p1, 1, np.where(p2, 2, 3))
# satellite change flags (scripts/satellite_changes.py): 'sombra' = probable new tower, 'cambio' = something was built
import os
sat = pd.read_csv('data/mapping/cambios_satelite.csv', dtype={'osm_id': 'Int64'}) if os.path.exists('data/mapping/cambios_satelite.csv') else pd.DataFrame(columns=['tipo', 'osm_id'])
nw = dict(zip(sat.osm_id.dropna().astype(int), sat.tipo.str[0]))
u['nw'] = u.id.map(nw)
u.loc[u.nw == 's', 'pr'] = 1
u.loc[(u.nw == 'c') & (u.pr == 3), 'pr'] = 2
print(u.pr.value_counts().sort_index().to_dict(), 'satellite flags on untagged:', u.nw.value_counts().to_dict())

# nearest named street (OSM)
so = json.load(open('data/raw/osm/streets.json'))
st = gpd.GeoDataFrame([{'n': e['tags']['name'], 'geometry': LineString([(p['lon'], p['lat']) for p in e['geometry']])}
     for e in so['elements'] if e['type'] == 'way' and len(e.get('geometry', [])) > 1 and e['tags'].get('name')
     and e['tags'].get('highway') not in ('footway', 'service', 'path', 'steps', 'cycleway', 'pedestrian')], crs=4326).to_crs(UTM)
near = gpd.sjoin_nearest(gpd.GeoDataFrame(u[['id']], geometry=u.pt, crs=UTM), st, max_distance=60, distance_col='sd')
u = u.merge(near.sort_values('sd').drop_duplicates('id')[['id', 'n']], on='id', how='left')

# per-district progress
summary = {'snapshot': snap, 'districts': {}}
for d, grp in b.groupby('d'):
    uu = u[u.d == d]
    summary['districts'][d] = {'total': int(len(grp)), 'tagged': int(grp.tagged.sum()), 'p1': int((uu.pr == 1).sum()), 'p2': int((uu.pr == 2).sum())}
# priority streets: most priority-1 buildings
sp = u[u.n.notna() & (u.pr <= 2)].copy()
sp['w'] = np.where(sp.pr == 1, 3, 1)
streets = []
for (n, d), grp in sp.groupby(['n', 'd']):
    p = gpd.GeoSeries(grp.pt, crs=UTM).to_crs(4326)
    c = p.iloc[int(np.argmin([q.distance(gpd.GeoSeries(grp.pt).union_all().centroid) for q in grp.pt]))]
    streets.append({'n': n, 'd': d, 'p1': int((grp.pr == 1).sum()), 'p2': int((grp.pr == 2).sum()), 'score': int(grp.w.sum()), 'lon': round(c.x, 6), 'lat': round(c.y, 6)})
streets = sorted(streets, key=lambda s: (-s['p1'], -s['p2']))[:15]
summary['streets'] = streets
sat_ok = sat.dropna(subset=['osm_id']).reset_index(drop=True)
if len(sat_ok):   # nearest named street to each flagged building, to name it in the app's list
    sp_ = gpd.GeoDataFrame(sat_ok[['osm_id']], geometry=gpd.points_from_xy(sat_ok.lon, sat_ok.lat), crs=4326).to_crs(UTM)
    nn = gpd.sjoin_nearest(sp_, st, max_distance=60, distance_col='sd').sort_values('sd')
    sat_ok['calle'] = nn[~nn.index.duplicated()].n.reindex(sat_ok.index)
summary['nuevos'] = [{'t': r.tipo, 'd': r.distrito, 'id': int(r.osm_id), 'pisos': None if pd.isna(r.pisos_osm) else int(r.pisos_osm),
                       'lat': r.lat, 'lon': r.lon, **({'n': r.calle} if isinstance(r.calle, str) else {})} for r in sat_ok.itertuples()]
summary['nuevos_fuente'] = 'Sentinel-2, abril 2022 vs abril 2026'
json.dump(summary, open('data/mapping/summary.json', 'w'), ensure_ascii=False, indent=1)
pd.DataFrame(streets).to_csv('data/mapping/calles_prioritarias.csv', index=False)

# app file: all untagged buildings, id + priority only
ua = u.set_geometry('geometry').copy()
ua['geometry'] = ua.simplify(1.2)
# best Mapillary street photo per building (scripts/mapillary_coverage.py): mp = photo id, mt = YYYY-MM
MP = json.load(open('data/mapping/mapillary_cobertura.json'))['edificios'] if os.path.exists('data/mapping/mapillary_cobertura.json') else {}
fc = json.loads(ua[['id', 'pr', 'nw', 'geometry']].to_crs(4326).to_json(drop_id=True))
for f in fc['features']:
    if f['properties'].get('nw') is None: f['properties'].pop('nw', None)
    ph = MP.get(str(f['properties']['id']))
    if ph:
        f['properties']['mp'], f['properties']['mt'] = ph[:2]
        if len(ph) > 2: f['properties']['mx'] = ph[2]
summary['fotos'] = {'p1': int(sum(1 for f in fc['features'] if f['properties']['pr'] == 1 and 'mp' in f['properties'])),
                    'p1_total': int((u.pr == 1).sum()),
                    'con_foto': int(sum(1 for f in fc['features'] if 'mp' in f['properties'])), 'total': len(fc['features'])}
json.dump(summary, open('data/mapping/summary.json', 'w'), ensure_ascii=False, indent=1)
def rnd(o):
    if isinstance(o, float): return round(o, 5)
    if isinstance(o, list): return [rnd(v) for v in o]
    if isinstance(o, dict): return {k: rnd(v) for k, v in o.items()}
    return o
json.dump(rnd(fc), open('app/public/data/osm_todo.json', 'w'), separators=(',', ':'))

# MapRoulette: priority 1 and 2, one task per building, OSM id so the editor opens it selected
mr = u[u.pr <= 2].set_geometry('geometry').to_crs(4326)
with open('data/mapping/maproulette_pisos.geojson', 'w') as f:
    for _, r in mr.iterrows():
        feat = {'type': 'Feature', 'geometry': json.loads(gpd.GeoSeries([r.geometry]).to_json())['features'][0]['geometry'],
                'properties': {'@id': f"way/{r.id}", 'osmIdentifier': f"way/{r.id}", 'prioridad': int(r.pr), 'distrito': r.d, 'calle': r.n if isinstance(r.n, str) else '',
                               'satelite': {'s': 'posible torre nueva', 'c': 'cambio desde 2022'}.get(r.nw, ''),
                               'foto_calle': f"https://www.mapillary.com/app/?pKey={MP[str(r.id)][0]}&focus=photo" + (f"&x={MP[str(r.id)][2]}&y=0.4" if len(MP[str(r.id)]) > 2 else '') if str(r.id) in MP else '',
                               'fecha_foto': MP[str(r.id)][1] if str(r.id) in MP else ''}}
        f.write(json.dumps({'type': 'FeatureCollection', 'features': [feat]}, ensure_ascii=False) + '\n')
print(json.dumps(summary['districts'], ensure_ascii=False))
print('top streets', [(s['n'], s['d'], s['p1']) for s in streets[:8]])
import os; print('osm_todo.json', os.path.getsize('app/public/data/osm_todo.json') // 1024, 'KB; maproulette tasks', len(mr))
