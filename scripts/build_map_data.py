"""Clip and simplify layers for the data-check map (app/public/data/data.json)."""
import geopandas as gpd, json
S, UTM = 'data/study/', 32718
STUDY = ['MAGDALENA DEL MAR', 'JESUS MARIA', 'SAN ISIDRO']
d = gpd.read_file(S+'distritos_lima.geojson')
area = d[d.NOMBDIST.isin(STUDY)].to_crs(UTM).buffer(180).union_all()
z = gpd.read_file(S+'zonificacion.geojson').to_crs(UTM)
z = z[z.intersects(area) & z.simb_zoni.fillna('').str.strip().ne('')]
z['geometry'] = z.simplify(1.0)
du = d.to_crs(UTM)
z['dist'] = gpd.sjoin(z.set_geometry(z.representative_point()), du[['NOMBDIST','geometry']], predicate='within', how='left')['NOMBDIST']
z = z[['simb_zoni', 'sclas_zoni', 'ordenanza', 'dist', 'geometry']].to_crs(4326)
dist = d[d.intersects(gpd.GeoSeries([area], crs=UTM).to_crs(4326).iloc[0])][['NOMBDIST', 'geometry']]
pts = gpd.read_file('data/boundary_samples.geojson')
pts = pts[['pair', 'street', 'zone_a', 'zone_b', 'label_a', 'label_b', 'a', 'b', 'atn_a', 'atn_b',
           'rules_a', 'rules_b', 'zone_differs', 'rulebook_differs', 'width_m', 'geometry']]
def fc(g): return json.loads(g.to_json(drop_id=True))
def rnd(o):
    if isinstance(o, float): return round(o, 6)
    if isinstance(o, list): return [rnd(x) for x in o]
    if isinstance(o, dict): return {k: rnd(v) for k, v in o.items()}
    return o
out = {'zoning': rnd(fc(z)), 'districts': rnd(fc(dist)), 'boundary': rnd(fc(pts))}
print(len(z), 'zones;', len(pts), 'boundary points')

# --- summary list of boundary streets (with a centre point to fly to) ---
import pandas as pd
summ = pd.read_csv('data/boundary_summary.csv')
P = gpd.read_file('data/boundary_samples.geojson')
items = []
for _, r in summ.iterrows():
    sub = P[(P.pair == r.pair) & (P.street == r.street)]
    if sub.empty or r.street.startswith('('): continue
    c = sub.to_crs(UTM).union_all().centroid
    c = gpd.GeoSeries([c], crs=UTM).to_crs(4326).iloc[0]
    BUILD = {'RDB','RDM','RDA','RDMA','VT','CV','CZ','CM','CIN','ZONA 1','ZONA 2'}
    both = sub.zone_a.isin(BUILD) & sub.zone_b.isin(BUILD)
    pctb = int(round(100 * (both & sub.zone_differs.astype(bool)).mean()))
    bp = sub[both & sub.zone_differs.astype(bool)].groupby(['zone_a','zone_b']).size().sort_values(ascending=False).head(3)
    items.append(dict(pctb=pctb, bpairs=', '.join(f'{x}↔{y} ({n})' for (x,y),n in bp.items()),
                      pair=r.pair, street=r.street, km=r.km, pct=int(r.pct_zone_differs), atn=r.atn,
                      pairs=r.zone_pairs, lon=round(c.x, 6), lat=round(c.y, 6)))
out['streets'] = items
json.dump(out, open('app/public/data/data.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(items), 'streets')
