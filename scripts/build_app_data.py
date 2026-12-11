"""Build app/public/data/data.json and rules.json for the buyer / neighbour prototype."""
import json, os, sys
import geopandas as gpd, pandas as pd
from shapely.geometry import LineString
sys.path.insert(0, 'scripts')
from engine import load_assigned, road_widths, estimate, UTM, S

STUDY = ['MAGDALENA DEL MAR', 'JESUS MARIA', 'SAN ISIDRO']
d0 = gpd.read_file(S + 'distritos_lima.geojson').to_crs(UTM)
area = d0[d0.NOMBDIST.isin(STUDY)].buffer(180).union_all()
z, d, plan, roads = load_assigned(clip=area)
z['geometry'] = z.simplify(1.0)

def fc(g, cols, tol=None):
    g = g[cols + ['geometry']].copy()
    if tol: g['geometry'] = g.simplify(tol)
    return rnd(json.loads(g.to_crs(4326).to_json(drop_id=True)))
def rnd(o):
    if isinstance(o, float): return round(o, 6)
    if isinstance(o, list): return [rnd(x) for x in o]
    if isinstance(o, dict): return {k: rnd(v) for k, v in o.items() if v is not None and v == v}
    return o

ACC = {'Jesus Maria': 'Jesús María', 'Brena': 'Breña', 'Lima': 'Cercado de Lima'}
def TITLE(s):
    if not isinstance(s, str): return s
    t = s.title().replace('Del Mar', 'del Mar')
    return ACC.get(t, t)
def PAIR(s): return ' ↔ '.join(TITLE(x.upper()) for x in s.split(' ↔ '))
z = z.rename(columns={'simb_zoni': 'z', 'ordenanza': 'o', 'plan_code': 'p', 'road_w': 'w', 'tbase': 'tb', 'tmax': 'tm', 'tflag': 'tf'})
z['d'] = z.dist.map(TITLE)
for c in ('tb', 'tm'): z[c] = z[c].astype('float').round(0)
zones = fc(z, ['z', 'd', 'rb', 'o', 'p', 'w', 'tb', 'tm', 'tf'])

plan_c = plan[plan.intersects(area)].copy()
# floors the map paints for each heights-plan polygon: same definition as the zoning colours (300 m² lot, no bonus),
# taken from the zoning code that covers most of it. Non-housing zones and non-numeric codes get none, so the zoning colour shows.
_ov = gpd.overlay(plan_c[['alt_code', 'geometry']].reset_index(names='pid'), z[['z', 'rb', 'dist', 'geometry']],
                  how='intersection', keep_geom_type=True)
_ov['a'] = _ov.area
_ov['tb'] = [estimate(r.z, r.rb, r.alt_code, None, r.dist)[0] if str(r.alt_code).isdigit() else None for r in _ov.itertuples()]
_dom = _ov.sort_values('a').groupby('pid').last()
plan_c['tb'] = _dom.tb.reindex(plan_c.index).astype('float').round(0)
plan_c['geometry'] = plan_c.simplify(0.8)
roads_c = roads[roads.intersects(area.buffer(300))].copy()
roads_c['n'] = (roads_c.TIPO_VIA.fillna('').str.title() + ' ' + roads_c.NOMBRE.fillna('').str.title()).str.strip()
roads_c = roads_c.rename(columns={'wsrc': 'ws', 'TRAMO_VIAL': 't'})

# zoning changes (IMP tracker layers)
ce = gpd.read_file(S + 'cambios_zonif_especificos.geojson').to_crs(UTM)
ce = ce[ce.intersects(area)].copy()
ce['k'] = 'esp'; ce['ord'] = 'Ord. ' + ce.N_ORD.astype(str) + '-MML'; ce['yr'] = ce['AÑOS']
ce['txt'] = ce.ORIGEN.fillna('?') + ' → ' + ce.DESTINO.fillna('?')
co = gpd.read_file(S + 'cambios_zonif_ordenanzas.geojson').to_crs(UTM)
co = co[co.intersects(area)].copy()
co['k'] = 'ord'; co['ord'] = co.ordenanza; co['yr'] = co['año']
co['txt'] = co.Tipo.fillna('').str.capitalize(); co['url'] = co.Link_Ordenanza
ch = pd.concat([ce[['k', 'ord', 'yr', 'txt', 'geometry']], co[['k', 'ord', 'yr', 'txt', 'url', 'geometry']]])
ch = gpd.GeoDataFrame(ch, crs=UTM)

# named streets (OSM, ODbL) for search and "which street am I on"
osm = json.load(open('data/raw/osm/streets.json'))
st = gpd.GeoDataFrame(
    [{'n': e['tags']['name'], 'geometry': LineString([(p['lon'], p['lat']) for p in e['geometry']])}
     for e in osm['elements'] if e['type'] == 'way' and len(e.get('geometry', [])) > 1 and e['tags'].get('name')
     and e['tags'].get('highway') not in ('footway', 'service', 'path', 'steps', 'cycleway', 'pedestrian')],
    crs=4326).to_crs(UTM)
st = st[st.intersects(area)].dissolve('n').reset_index()
st['geometry'] = st.simplify(3)

# street search: each street split by the study district it runs through, with the bounding box of that stretch.
# Boundary avenues count for both sides (20 m buffer); short crossings into the next district are dropped.
SD = ['San Isidro', 'Jesús María', 'Magdalena del Mar']
dpoly = {TITLE(n): d0[d0.NOMBDIST == n].geometry.iloc[0].buffer(20) for n in STUDY}
search = []
for r in st.itertuples():
    parts = {k: r.geometry.intersection(g) for k, g in dpoly.items()}
    lens = {k: v.length for k, v in parts.items() if not v.is_empty}
    if not lens: continue
    top = max(lens.values())
    for k, L in lens.items():
        if L < 60 and L < top: continue
        b = gpd.GeoSeries([parts[k]], crs=UTM).to_crs(4326).total_bounds
        search.append([r.n, SD.index(k)] + [round(float(x), 5) for x in b])
search.sort(key=lambda x: (x[0], x[1]))

pts = gpd.read_file('data/boundary_samples.geojson')
pts = pts[['pair', 'street', 'zone_a', 'zone_b', 'a', 'b', 'rb_a', 'rb_b', 't_a', 't_b', 'zone_differs', 'rulebook_differs', 'width_m', 'geometry']]
pts['a'] = pts.a.map(TITLE); pts['b'] = pts.b.map(TITLE); pts['pair'] = pts.pair.map(PAIR)

dist = d0[d0.intersects(area.buffer(400))][['NOMBDIST', 'geometry']].copy()
dist['n'] = dist.NOMBDIST.map(TITLE)

summ = pd.read_csv('data/boundary_summary.csv')
P = gpd.read_file('data/boundary_samples.geojson')
BUILD = {'RDB', 'RDM', 'RDA', 'RDMA', 'VT', 'CV', 'CZ', 'CM', 'CIN'}
items = []
for _, r in summ.iterrows():
    sub = P[(P.pair == r.pair) & (P.street == r.street)]
    if sub.empty or r.street.startswith('('): continue
    c = gpd.GeoSeries([sub.to_crs(UTM).union_all().centroid], crs=UTM).to_crs(4326).iloc[0]
    both = sub.zone_a.isin(BUILD) & sub.zone_b.isin(BUILD)
    pctb = int(round(100 * (both & sub.zone_differs.astype(bool)).mean()))
    items.append(dict(pair=PAIR(r.pair), street=r.street, km=r.km, pctb=pctb, gap2=int(r.gap2),
                      heights=r.heights if isinstance(r.heights, str) else '', pairs=r.zone_pairs,
                      lon=round(c.x, 6), lat=round(c.y, 6)))

# three-district corners and the San Isidro / Magdalena line (scripts/tripoints.py)
T = json.load(open('data/tripoints.json'))
def tt(o):
    if isinstance(o, dict): return {(TITLE(k) if isinstance(k, str) and k.isupper() and len(k) > 3 else k): tt(v) for k, v in o.items()}
    if isinstance(o, list): return [tt(x) for x in o]
    if isinstance(o, str) and o.isupper() and o in set(d0.NOMBDIST): return TITLE(o)
    return o
tri = [tt(t) for t in T['tripoints'] if t['coded'] >= 2]
wi = T['whatif_si_mag']
wi['by_code'] = [dict(d=TITLE(k.split('|')[0]), z=k.split('|')[1], **v) for k, v in wi['by_code'].items()]
dg = d0.set_index('NOMBDIST').geometry
sim = dg['SAN ISIDRO'].boundary.intersection(dg['MAGDALENA DEL MAR'].buffer(5))
wi['line'] = rnd(json.loads(gpd.GeoSeries([sim.simplify(2)], crs=UTM).to_crs(4326).to_json(drop_id=True))['features'][0]['geometry'])

# seismic soil zones (CISMID microzonation)
so = gpd.read_file(S + 'microzonif_sismica.geojson').to_crs(UTM)
so = so[so.intersects(area.buffer(400))].copy()
so['geometry'] = so.intersection(area.buffer(400))
so = so[~so.is_empty].dissolve('id_zona').reset_index().rename(columns={'id_zona': 'sz'})

# OpenStreetMap buildings with a floor count (ODbL). Partial: absence means nothing.
import re as _re
from shapely.geometry import Polygon as _P
_num = lambda v: float(_re.match(r'[\d.]+', v).group()) if v and _re.match(r'[\d.]+', v) else None
ob = []
for e in json.load(open('data/raw/osm/buildings.json'))['elements']:
    t = e.get('tags', {})
    if e['type'] != 'way' or len(e.get('geometry', [])) < 4 or not (t.get('building') or t.get('building:part')): continue
    lv = _num(t.get('building:levels')); h = _num(t.get('height'))
    lv = lv if lv else (round(h / 3) if h else None)
    if not lv or lv < 1 or lv > 80: continue
    try: ob.append({'lv': int(lv), 'id': e['id'], 'all': 1, 'geometry': _P([(q['lon'], q['lat']) for q in e['geometry']])})
    except Exception: pass
ob = gpd.GeoDataFrame(ob, crs=4326).to_crs(UTM)
_mp = json.load(open('data/mapping/mapillary_cobertura.json'))['edificios'] if os.path.exists('data/mapping/mapillary_cobertura.json') else {}
ob['mp'] = ob.id.map(lambda i: _mp.get(str(i), [None, None])[0]); ob['mt'] = ob.id.map(lambda i: _mp.get(str(i), [None, None])[1])
ob['mx'] = ob.id.map(lambda i: (_mp.get(str(i), [])[2:] or [None])[0])
ob = ob[ob.intersects(area.buffer(300))]
allb = [e for e in json.load(open('data/raw/osm/buildings.json'))['elements'] if e['type'] == 'way' and e.get('tags', {}).get('building')]
ab = gpd.GeoDataFrame(geometry=[_P([(q['lon'], q['lat']) for q in e['geometry']]).representative_point() for e in allb if len(e.get('geometry', [])) >= 4], crs=4326).to_crs(UTM)
cov = {}
for n in STUDY:
    g = d0[d0.NOMBDIST == n].geometry.iloc[0]
    tot = ab.within(g).sum(); tag = ob.representative_point().within(g).sum()
    cov[TITLE(n)] = round(100 * tag / tot, 1) if tot else None
print('osm tagged', len(ob), cov)

out = {'zoning': zones,
       'plan': fc(plan_c, ['alt_code', 'tb']),
       'roads': fc(roads_c, ['n', 'w', 'ws', 't'], tol=2),
       'changes': fc(ch, ['k', 'ord', 'yr', 'txt', 'url'], tol=1),
       'streets': fc(st, ['n']),
       'street_search': {'districts': SD, 'items': search},
       'districts': fc(dist, ['n'], tol=2),
       'boundary': fc(pts.to_crs(UTM), ['pair', 'street', 'zone_a', 'zone_b', 'a', 'b', 'rb_a', 'rb_b', 't_a', 't_b', 'zone_differs', 'rulebook_differs', 'width_m']),
       'conflicts': items,
       'soil': fc(so, ['sz'], tol=3),
       'osm': fc(ob, ['lv', 'id', 'mp', 'mt', 'mx'], tol=0.8),
       'osm_cov': cov,
       'mapping': json.load(open('data/mapping/summary.json')),
       'tripoints': tri,
       'whatif': wi,
       'built': '2026-12-08'}
json.dump(out, open('app/public/data/data.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(json.load(open('data/rules.json')), open('app/public/data/rules.json', 'w'), ensure_ascii=False, indent=1)
for k, v in out.items():
    if isinstance(v, dict) and 'features' in v: print(k, len(v['features']), len(json.dumps(v, ensure_ascii=False)) // 1024, 'KB')
print(z.groupby(['rb', 'tf']).size())
