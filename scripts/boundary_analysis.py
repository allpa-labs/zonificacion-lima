"""Compare zoning on both sides of district boundaries around the study districts.
Inputs: data/study/*.geojson (IMP ArcGIS), data/raw/osm/streets.json (OSM, ODbL).
Outputs: data/boundary_samples.geojson, data/boundary_summary.csv"""
import json, geopandas as gpd, pandas as pd, numpy as np
from shapely.geometry import LineString
S, UTM = 'data/study/', 32718
STUDY = ['MAGDALENA DEL MAR', 'JESUS MARIA', 'SAN ISIDRO']
# Governing instruments per district (IMP "Planos de Zonificación" table, fetched 2026-12-07)
RULES = {
 'JESUS MARIA': ('ATN II', 'Ord. 1017-MML (plano), 1015/1076-MML (parámetros)'),
 'MAGDALENA DEL MAR': ('ATN II', 'Ord. 1017-MML (plano), 1015/1076-MML (parámetros)'),
 'LINCE': ('ATN II', 'Ord. 1017-MML (plano), 1015/1076-MML (parámetros)'),
 'PUEBLO LIBRE': ('ATN II', 'Ord. 1017-MML (plano), 1015/1076-MML (parámetros)'),
 'BREÑA': ('ATN II', 'Ord. 1017-MML (plano), 1015/1076-MML (parámetros)'),
 'SAN MIGUEL': ('ATN II', 'Ord. 1098-MML (plano), 1015/1076-MML (parámetros)'),
 'SURQUILLO': ('ATN II', 'Ord. 1076-MML (plano), 1015/1076-MML (parámetros)'),
 'LA VICTORIA': ('ATN II', 'Ord. 1082-MML (plano), 1015/1076-MML (parámetros)'),
 'SAN ISIDRO': ('ATN III', 'Ord. 950-MML (plano y parámetros), alturas Ord. 1328-MML'),
 'MIRAFLORES': ('ATN III', 'Ord. 920-MML (plano y parámetros), plano de alturas'),
 'SAN BORJA': ('ATN III', 'Ord. 1063-MML (plano y parámetros), plano de alturas'),
 'LIMA': ('ATN IV', 'Cercado de Lima (Ord. 2649 / Centro Histórico)'),
}
import sys; sys.path.insert(0, 'scripts')
from engine import load_assigned, RB_LABEL
ATN_OF = {'ATN2': 'ATN II', 'SI': 'ATN III', 'MAG3': 'ATN III'}
z, d, _, _ = load_assigned()   # rulebook by location (Magdalena is split ATN II / III), heights estimated
osm = json.load(open('data/raw/osm/streets.json'))
st = gpd.GeoDataFrame(
    [{'name': e['tags'].get('name'), 'hw': e['tags'].get('highway'),
      'geometry': LineString([(p['lon'], p['lat']) for p in e['geometry']])}
     for e in osm['elements'] if e['type'] == 'way' and len(e.get('geometry', [])) > 1
     and e['tags'].get('highway') not in ('footway', 'service', 'path', 'steps', 'cycleway', 'pedestrian')],
    crs=4326).to_crs(UTM)
st_sidx = st.sindex
v = gpd.read_file(S+'sistema_vial.geojson').to_crs(UTM)

dd = d.set_index('NOMBDIST')
pairs = []
for a in STUDY:
    for b in dd.index:
        if a == b or (b, a) in pairs: continue
        if dd.loc[a].geometry.buffer(2).intersection(dd.loc[b].geometry.buffer(2)).area > 500:
            pairs.append((a, b))
rows = []
for a, b in pairs:
    line = dd.loc[a].geometry.boundary.intersection(dd.loc[b].geometry.buffer(3))
    segs = [line] if line.geom_type == 'LineString' else [g for g in getattr(line, 'geoms', []) if g.geom_type == 'LineString']
    za, zb = z[z.dist == a], z[z.dist == b]
    for seg in segs:
        for i in range(int(seg.length // 25) + 1):
            p = seg.interpolate(i * 25)
            def near(zz, r=70):
                c = zz.iloc[list(zz.sindex.query(p.buffer(r)))]
                if c.empty: return None
                return c.loc[c.distance(p).idxmin()]
            ra, rb = near(za), near(zb)
            if ra is None or rb is None: continue
            cand = st.iloc[list(st_sidx.query(p.buffer(30)))]
            cand = cand[cand.name.notna()]
            name = cand.loc[cand.distance(p).idxmin(), 'name'] if not cand.empty else None
            vc = v[v.distance(p) < 35]
            width = vc.loc[vc.distance(p).idxmin(), 'SECC_TOTAL'] if not vc.empty else None
            rows.append(dict(a=a, b=b, pair=f'{a.title()} ↔ {b.title()}', street=name,
                 width_m=width if width and width > 0 else None,
                 zone_a=ra.simb_zoni, zone_b=rb.simb_zoni, label_a=ra.etiqueta, label_b=rb.etiqueta,
                 atn_a=ATN_OF.get(ra.rb) or RULES.get(a, ('?',))[0], atn_b=ATN_OF.get(rb.rb) or RULES.get(b, ('?',))[0],
                 rules_a=RB_LABEL[ra.rb], rules_b=RB_LABEL[rb.rb], rb_a=ra.rb, rb_b=rb.rb,
                 t_a=ra.tbase, t_b=rb.tbase, tf_a=ra.tflag, tf_b=rb.tflag,
                 x=p.x, y=p.y))
df = pd.DataFrame(rows)
# RIN art. 5.10: RDB on calle Ricardo Angulo (ex calle 1) in San Isidro: 5 floors (3 + 2 set back)
for side in 'ab':
    m = df.street.fillna('').str.contains('Angulo') & (df['rb_' + side] == 'SI') & (df['zone_' + side] == 'RDB')
    df.loc[m, 't_' + side] = 5; df.loc[m, 'tf_' + side] = 'specific'
df['zone_differs'] = df.zone_a != df.zone_b
df['rulebook_differs'] = df.rb_a != df.rb_b
df['height_gap'] = (df.t_a - df.t_b).abs()
df['street'] = df.street.fillna('(sin nombre en OSM)')
g = gpd.GeoDataFrame(df, geometry=gpd.points_from_xy(df.x, df.y), crs=UTM).to_crs(4326)
g.drop(columns=['x', 'y']).to_file('data/boundary_samples.geojson', driver='GeoJSON')

def toppairs(ix):
    s = df.loc[ix].groupby(['zone_a', 'zone_b']).size().sort_values(ascending=False).head(4)
    return ', '.join(f'{x}↔{y} ({n})' for (x, y), n in s.items())
def hpair(ix):
    x = df.loc[ix].dropna(subset=['t_a', 't_b'])
    if x.empty: return ''
    s = x.groupby(['t_a', 't_b']).size().sort_values(ascending=False).head(2)
    return ', '.join(f'{int(p)}↔{int(q)} pisos ({n})' for (p, q), n in s.items())
summ = (df.groupby(['pair', 'street']).agg(
            km=('zone_a', lambda s: round(len(s) * 0.025, 2)),
            pct_zone_differs=('zone_differs', lambda s: round(100 * s.mean())),
            atn=('atn_a', lambda s: f"{s.iloc[0]} vs {df.loc[s.index[0], 'atn_b']}"),
            width_m=('width_m', 'max'),
            gap2=('height_gap', lambda s: round(100 * (s >= 2).mean())),
            heights=('t_a', lambda s: hpair(s.index)),
            zone_pairs=('zone_a', lambda s: toppairs(s.index))).reset_index())
summ = summ[summ.km >= 0.2].sort_values(['pct_zone_differs', 'km'], ascending=False)
summ.to_csv('data/boundary_summary.csv', index=False)
pd.set_option('display.width', 260); pd.set_option('display.max_colwidth', 70); pd.set_option('display.max_rows', 200)
print(summ.to_string(index=False))
print('\nTotal boundary sampled km:', round(len(df) * 0.025, 1),
      '| zone differs at', round(100 * df.zone_differs.mean()), '% of points',
      '| different rulebook at', round(100 * df.rulebook_differs.mean()), '%',
      '| typical height known both sides at', round(100 * df.height_gap.notna().mean()), '%, gap >=2 floors at',
      round(100 * (df.height_gap >= 2).mean()), '% of all points')
