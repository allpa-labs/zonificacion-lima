"""Flag places where something big seems to have been built between April 2022 and April 2026.

Input:  data/raw/s2/*.tif from scripts/fetch_sentinel2.py (Copernicus Sentinel-2, 10 m), OSM buildings.
Output: data/mapping/cambios_satelite.csv   one row per flagged place, with the OSM building it points to

Two signals, both compared at the same season (April) so the sun casts the same shadows:
  sombra  a dark patch that is in April 2026 and June 2026 but was not in April 2022, with changed pixels
          on its sun side. Tall buildings cast shadows to the south-west here; at 10 m per pixel this shows
          new towers of roughly 20+ floors and misses ~10-floor buildings.
  cambio  a block of pixels whose colour changed a lot in April 2026 and still in January 2026 (so it is not
          one bad day). It catches construction sites, demolitions and new roofs, also low ones and
          renovations, so it says "go and look", nothing about height.

Satellite flags only tell volunteers where to look. No height or floor count is derived or published, and
nothing here should be copied into OSM: floors are counted from the street.
Contains modified Copernicus Sentinel data 2022, 2026.
"""
import json, re, sys
import numpy as np, pandas as pd, geopandas as gpd, rasterio
from rasterio.features import shapes, rasterize
from scipy import ndimage
from shapely.geometry import shape, Polygon
from shapely import affinity
sys.path.insert(0, 'scripts')
from engine import S

D0, D1, DJAN, DJUN = '2022-04-05', '2026-04-14', '2026-01-04', '2026-06-13'
SUN_AZ = 50.6          # sun azimuth at the 2026-04-14 overpass (STAC view:sun_azimuth); shadows point the other way
STUDY = {'MAGDALENA DEL MAR': 'Magdalena del Mar', 'JESUS MARIA': 'Jesús María', 'SAN ISIDRO': 'San Isidro'}

def load(d):
    with rasterio.open(f'data/raw/s2/{d}.tif') as s: return s.read().astype(float), s.transform, s.crs
a, T, crs = load(D0); b, _, _ = load(D1); c, _, _ = load(DJAN); w, _, _ = load(DJUN)
bad = lambda x: np.isin(x[4], [0, 1, 3, 8, 9, 10])   # SCL: no data, saturated, cloud shadow, clouds, cirrus
m = ~(bad(a) | bad(b) | bad(c) | bad(w))

dist = gpd.read_file(S + 'distritos_lima.geojson').to_crs(crs)
dist = dist[dist.NOMBDIST.isin(STUDY)].assign(d=lambda x: x.NOMBDIST.map(STUDY))
inside = rasterize([(g, 1) for g in dist.geometry], out_shape=m.shape, transform=T).astype(bool)

def norm(x):  # match each 2026 band to 2022 by robust percentiles, so a hazier day does not look like change
    y = x.copy()
    for i in range(4):
        p = np.percentile(a[i][m], [5, 50, 95]); q = np.percentile(x[i][m], [5, 50, 95])
        y[i] = (x[i] - q[1]) * (p[2] - p[0]) / (q[2] - q[0]) + p[1]
    return y
b, c, w = norm(b), norm(c), norm(w)
diff = lambda x: np.sqrt(((x[:4] - a[:4]) ** 2).sum(0))
db, dc = diff(b), diff(c)
ndvi = lambda x: (x[3] - x[2]) / (x[3] + x[2] + 1)
br = lambda x: x[:3].mean(0)
water = ndimage.binary_dilation(np.isin(a[4], [6]) | np.isin(b[4], [6]), iterations=15)   # 150 m from sea and pools
ok = m & inside & ~water

def blobs(mask, min_px, extra=lambda px: {}):
    lab, _ = ndimage.label(mask, np.ones((3, 3)))
    rows = []
    for g, v in shapes(lab.astype('int32'), mask=lab > 0, transform=T):
        px = lab == int(v)
        rows.append({'cid': int(v), 'px': int(px.sum()), **extra(px), 'geometry': shape(g)})
    if not rows: return gpd.GeoDataFrame(columns=['cid', 'px', 'geometry'], crs=crs)
    k = gpd.GeoDataFrame(rows, crs=crs).dissolve('cid', aggfunc='first').reset_index()
    return k[k.px >= min_px]

# cambio: big, persistent colour change, away from parks and sports fields (grass <-> dirt is not building)
veg = ndimage.binary_dilation((ndvi(a) > 0.25) | (ndvi(b) > 0.25) | (ndvi(c) > 0.25), iterations=1)
ch = (db > np.percentile(db[m & inside], 97)) & (dc > np.percentile(dc[m & inside], 97)) & ok & ~veg
ch = ndimage.binary_opening(ch, np.ones((2, 2)))
cambio = blobs(ch, 4).assign(tipo='cambio')

# sombra: new dark patch in April and June 2026, not dark in April 2022 within 10 m (allows misregistration)
veg2 = (ndvi(a) > 0.15) | (ndvi(b) > 0.15) | (ndvi(w) > 0.15)
thr = np.percentile(br(a)[inside & m], 6)
new = (br(b) < thr * 1.1) & (br(w) < thr * 1.3) & ~ndimage.binary_dilation(br(a) < thr * 1.15, np.ones((3, 3))) & ok & ~veg2
new = ndimage.binary_opening(new, np.ones((2, 1))) | ndimage.binary_opening(new, np.ones((1, 2)))
chg90 = db > np.percentile(db[m & inside], 90)
def sun_side(px):   # share of changed pixels 10-50 m towards the sun (up and right in the image)
    ne = np.zeros_like(px)
    for k in range(1, 6): ne |= np.roll(np.roll(px, -k, 0), k, 1)
    return {'chg_ne': float(chg90[ne & ~px].mean())}
sombra = blobs(new, 2, sun_side)
sombra = sombra[sombra.chg_ne >= 0.3].assign(tipo='sombra')
print('sombra', len(sombra), 'cambio', len(cambio))

# point each flag at an OSM building: for a shadow, the building up to 60 m towards the sun; else the one under it
num = lambda v: float(re.match(r'[\d.]+', v).group()) if v and re.match(r'[\d.]+', v) else None
rows = []
for e in json.load(open('data/raw/osm/buildings.json'))['elements']:
    t = e.get('tags', {})
    if e['type'] == 'way' and t.get('building') and len(e.get('geometry', [])) > 3:
        rows.append({'osm_id': e['id'], 'pisos_osm': num(t.get('building:levels')),
                     'geometry': Polygon([(q['lon'], q['lat']) for q in e['geometry']]).buffer(0)})
osm = gpd.GeoDataFrame(rows, crs=4326).to_crs(crs)
az = np.deg2rad(SUN_AZ)
out = []
for t in pd.concat([sombra, cambio]).itertuples():
    g = t.geometry
    z = g.union(affinity.translate(g, 60 * np.sin(az), 60 * np.cos(az))).convex_hull if t.tipo == 'sombra' else g.buffer(5)
    hit = osm[osm.intersects(z)]
    hit = hit.assign(ov=hit.intersection(z).area).sort_values('ov', ascending=False)
    top = hit.iloc[0] if len(hit) else None
    p = (top.geometry.representative_point() if top is not None else g.centroid)
    out.append({'tipo': t.tipo, 'm2': t.px * 100, 'osm_id': None if top is None else int(top.osm_id),
                'pisos_osm': None if top is None else top.pisos_osm, 'geometry': p})
o = gpd.GeoDataFrame(out, crs=crs)
o = o.sjoin(dist[['d', 'geometry']], predicate='within', how='left').drop(columns='index_right')
o = o[o.d.notna()]   # the building a shadow points to can sit across the district line
o = o.sort_values(['tipo', 'm2'], ascending=[False, False]).drop_duplicates('osm_id', keep='first')   # one row per building, sombra wins
ll = o.to_crs(4326)
o['lat'], o['lon'] = ll.geometry.y.round(6), ll.geometry.x.round(6)
o['osm_id'] = o.osm_id.astype('Int64')
o[['tipo', 'd', 'm2', 'osm_id', 'pisos_osm', 'lat', 'lon']].rename(columns={'d': 'distrito'}).to_csv(
    'data/mapping/cambios_satelite.csv', index=False)
print(o.groupby(['tipo', 'd']).size().to_dict(), 'already counted in OSM:', int(o.pisos_osm.notna().sum()))
