"""Compare 3D-GloBFP (2020, CC BY 4.0) estimated heights with OSM floor counts in the study area."""
import json, re, sys
import geopandas as gpd, pandas as pd, numpy as np
from shapely.geometry import Polygon
sys.path.insert(0, 'scripts')
from engine import UTM, S

STUDY = ['MAGDALENA DEL MAR', 'JESUS MARIA', 'SAN ISIDRO']
d0 = gpd.read_file(S + 'distritos_lima.geojson').to_crs(UTM)
d0 = d0[d0.NOMBDIST.isin(STUDY)][['NOMBDIST', 'geometry']]
num = lambda v: float(re.match(r'[\d.]+', v).group()) if v and re.match(r'[\d.]+', v) else None
rows = []
for e in json.load(open('data/raw/osm/buildings.json'))['elements']:
    t = e.get('tags', {})
    if e['type'] != 'way' or len(e.get('geometry', [])) < 4 or not t.get('building'): continue
    lv = num(t.get('building:levels')); h = num(t.get('height'))
    lv = lv if lv else (round(h / 3) if h else None)
    if not lv or lv < 1 or lv > 80: continue
    try: rows.append({'id': e['id'], 'lv': lv, 'src': 'levels' if t.get('building:levels') else 'height', 'geometry': Polygon([(q['lon'], q['lat']) for q in e['geometry']])})
    except Exception: pass
o = gpd.GeoDataFrame(rows, crs=4326).to_crs(UTM)
o = gpd.sjoin(o, d0, predicate='intersects').drop(columns='index_right').drop_duplicates('id')
g = gpd.read_file('data/raw/heights/globfp_lima_moderna.gpkg').to_crs(UTM)
print('globfp in bbox', len(g))
# area-weighted GloBFP height over each OSM footprint (GloBFP footprints differ from OSM ones)
x = gpd.overlay(o[['id', 'geometry']], g[['Height', 'geometry']], how='intersection', keep_geom_type=True)
x['a'] = x.area
w = x.groupby('id').apply(lambda d: pd.Series({'gh': np.average(d.Height, weights=d.a), 'ghmax': d.Height.max(), 'cov': d.a.sum()}), include_groups=False)
o = o.join(w, on='id'); o['cov'] = o['cov'] / o.area
m = o[o['cov'] > 0.5].copy()
m['glv'] = m.gh / 3
m['err'] = m.glv - m.lv
print('matched', len(m), 'of', len(o))
bins = [0, 3, 5, 8, 12, 20, 80]
m['band'] = pd.cut(m.lv, bins, labels=['1-3', '4-5', '6-8', '9-12', '13-20', '21+'])
t = m.groupby('band', observed=True).agg(n=('lv', 'size'), osm_med=('lv', 'median'), globfp_med=('glv', 'median'),
                                       mae=('err', lambda e: e.abs().mean()), bias=('err', 'median'),
                                       within2=('err', lambda e: (e.abs() <= 2).mean()))
print(t.round(2))
print('overall MAE floors', m.err.abs().mean().round(2), 'within 2 floors', (m.err.abs() <= 2).mean().round(2))
print('corr', np.corrcoef(m.lv, m.glv)[0, 1].round(2))
# can GloBFP flag tall buildings? threshold 8+ floors
for thr in [6, 8, 10]:
    tp = ((m.lv >= 8) & (m.glv >= thr)).sum(); fn = ((m.lv >= 8) & (m.glv < thr)).sum(); fp = ((m.lv < 8) & (m.glv >= thr)).sum()
    print(f'flag glv>={thr}: catches {tp}/{tp+fn} of 8+ floor buildings, false alarms {fp}')
m.drop(columns='geometry').to_csv('data/heights_validation.csv', index=False)
print('globfp height dist (floors) in districts:')
gd = gpd.sjoin(g, d0, predicate='within')
print((gd.Height / 3).describe().round(1))
print('globfp buildings >= 8 floors by district', gd[gd.Height >= 24].groupby('NOMBDIST').size().to_dict())

# --- GlobalBuildingAtlas GBA.Height (3 m raster, ~2019, CC BY-NC 4.0) ---
from rasterstats import zonal_stats
import rasterio
with rasterio.open('data/raw/heights/gba_height_lima_moderna.tif') as r: rc = r.crs
oo = o.to_crs(rc)
zs = zonal_stats(oo.geometry, 'data/raw/heights/gba_height_lima_moderna.tif', stats=['median', 'max', 'percentile_90', 'count'], nodata=-1)
o['b_med'] = [z['median'] for z in zs]; o['b_p90'] = [z['percentile_90'] for z in zs]; o['b_max'] = [z['max'] for z in zs]
for col in ['b_med', 'b_p90', 'b_max']:
    q = o.dropna(subset=[col]).copy(); q['blv'] = q[col] / 3; q['err'] = q.blv - q.lv
    q['band'] = pd.cut(q.lv, bins, labels=['1-3', '4-5', '6-8', '9-12', '13-20', '21+'])
    print('\nGBA', col, 'n', len(q), 'MAE', q.err.abs().mean().round(2), 'within2', (q.err.abs() <= 2).mean().round(2), 'corr', np.corrcoef(q.lv, q.blv)[0, 1].round(2))
    print(q.groupby('band', observed=True).agg(n=('lv', 'size'), osm=('lv', 'median'), gba=('blv', 'median'), mae=('err', lambda e: e.abs().mean()), within2=('err', lambda e: (e.abs() <= 2).mean())).round(2))
    for thr in [6, 8]:
        tp = ((q.lv >= 8) & (q.blv >= thr)).sum(); fn = ((q.lv >= 8) & (q.blv < thr)).sum(); fp = ((q.lv < 8) & (q.blv >= thr)).sum()
        print(f'  flag >={thr}: catches {tp}/{tp+fn} of 8+, false alarms {fp}')
o.drop(columns='geometry').to_csv('data/heights_validation.csv', index=False)
