"""EXPLORATION: how much more housing could each avenue's surroundings receive under current zoning, and what
would that add to the avenue at rush hour? Not used by the app yet. Outputs in data/sim/.

Method (first pass, every parameter at the top so it can be replaced by a cited figure):
  1. Each zoning polygon where housing is allowed gets an allowed floor area = land area x (1 - open space) x
     allowed floors at the 300 m2 reference lot (tbase, from scripts/engine.py).
  2. Current floor area = OSM building footprints inside it x floors: the OSM floor count where tagged,
     else the 3D-GloBFP 2020 height / 3 m (it underestimates towers, so headroom is overstated near towers),
     else 2 floors.
  3. Headroom = allowed - current, never below 0. Flats = headroom x saleable share / flat size.
  4. Each polygon loads the nearest avenue of the metropolitan road system within 400 m. Added rush-hour car
     trips = flats x trips per flat. Capacity = lanes (MML cross-sections, both directions) x veh/h per lane.
  5. A realised-densification check per avenue (already-built floor area on the lots facing it, OSM towers of
     8+ floors, Sentinel-2 change flags) tests whether the method ranks Salaverry and San Felipe high.
"""
import json, re, sys
import numpy as np, pandas as pd, geopandas as gpd
sys.path.insert(0, 'scripts')
from engine import load_assigned, UTM, S

P = dict(open_space=0.30, saleable=0.80, flat_m2=70, floor_m=3.0, default_floors=2,
         catch_m=400, front_m=60, peak_car_trips_per_flat=0.35, veh_per_lane_h=900,
         lanes_default={'EXPRESA METROPOLITANA': 6, 'ARTERIALES': 4, 'COLECTORA': 2})
HOUSING = {'RDB', 'RDM', 'RDA', 'RDMA', 'CZ', 'CV', 'CM', 'VT'}
STUDY = ['MAGDALENA DEL MAR', 'JESUS MARIA', 'SAN ISIDRO']

d = gpd.read_file(S + 'distritos_lima.geojson').to_crs(UTM)
d = d[d.NOMBDIST.isin(STUDY)]
area = d.union_all()
z, *_ = load_assigned(clip=area)
z = z[z.representative_point().within(area) & z.simb_zoni.isin(HOUSING) & z.tbase.notna()].copy()
z['zid'] = range(len(z))
z['land'] = z.area
z['allowed'] = z.land * (1 - P['open_space']) * z.tbase

# current floor area
num = lambda v: float(re.match(r'[\d.]+', v).group()) if v and re.match(r'[\d.]+', v) else None
from shapely.geometry import Polygon
rows = []
for e in json.load(open('data/raw/osm/buildings.json'))['elements']:
    t = e.get('tags', {})
    if e['type'] == 'way' and t.get('building') and len(e.get('geometry', [])) > 3 and t.get('building') not in ('roof', 'construction'):
        rows.append({'bid': e['id'], 'lv': num(t.get('building:levels')),
                     'geometry': Polygon([(q['lon'], q['lat']) for q in e['geometry']]).buffer(0)})
b = gpd.GeoDataFrame(rows, crs=4326).to_crs(UTM)
g = gpd.read_file('data/raw/heights/globfp_lima_moderna.gpkg').to_crs(UTM)[['Height', 'geometry']]
x = gpd.overlay(b[b.lv.isna()][['bid', 'geometry']], g, how='intersection', keep_geom_type=True)
x['a'] = x.area
gh = x.groupby('bid').apply(lambda q: np.average(q.Height, weights=q.a), include_groups=False)
b['fl'] = b.lv.fillna(b.bid.map(gh / P['floor_m']).round().clip(lower=1)).fillna(P['default_floors'])
b['src'] = np.where(b.lv.notna(), 'osm', np.where(b.bid.isin(gh.index), 'globfp', 'default'))
ov = gpd.overlay(z[['zid', 'geometry']], b[['bid', 'fl', 'geometry']], how='intersection', keep_geom_type=True)
ov['gfa'] = ov.area * ov.fl
z = z.merge(ov.groupby('zid').gfa.sum().rename('current'), on='zid', how='left').fillna({'current': 0})
z['headroom'] = (z.allowed - z.current).clip(lower=0)
z['flats_now'] = z.current * P['saleable'] / P['flat_m2']
z['flats_more'] = z.headroom * P['saleable'] / P['flat_m2']
print('housing zones', len(z), 'land ha', round(z.land.sum() / 1e4), 'current GFA ha', round(z.current.sum() / 1e4),
      'allowed GFA ha', round(z.allowed.sum() / 1e4), 'headroom ha', round(z.headroom.sum() / 1e4))
print('floor source share of footprint:', b.assign(a=b.area).groupby('src').a.sum().div(b.area.sum()).round(2).to_dict())

# avenues
v = gpd.read_file(S + 'sistema_vial.geojson').to_crs(UTM)
v = v[v.intersects(area.buffer(100))].copy()
v['name'] = v.NOMBRE.where(v.NOMBRE.str.strip() != '', v.NOMB_SECC).str.strip()
v['name'] = v.name.replace({'J.PRADO OESTE': 'JAVIER PRADO', 'JAVIER PRADO OESTE': 'JAVIER PRADO'})
av = v.dissolve('name', aggfunc={'CLASIF': 'first'}).reset_index()
av['geometry'] = av.intersection(area.buffer(100))
av = av[~av.is_empty]
sec = gpd.read_file(S + 'secciones_viales.geojson').to_crs(UTM)
sec['lanes'] = sec.CARRIL_D.fillna(0) + sec.CARRIL_I.fillna(0)
sec = sec[sec.lanes > 0]
ln = gpd.sjoin_nearest(sec[['lanes', 'geometry']], av[['name', 'geometry']], max_distance=40)
av = av.merge(ln.groupby('name').lanes.median().rename('lanes'), on='name', how='left')
av['lanes_src'] = np.where(av.lanes.notna(), 'MML', 'default')
av['lanes'] = av.lanes.fillna(av.CLASIF.map(P['lanes_default'])).fillna(2)
av['cap'] = av.lanes * P['veh_per_lane_h']

zc = gpd.GeoDataFrame(z[['zid', 'flats_now', 'flats_more', 'current', 'allowed', 'land']], geometry=z.representative_point(), crs=UTM)
j = gpd.sjoin_nearest(zc, av[['name', 'geometry']], max_distance=P['catch_m'], distance_col='dist')
j = j.sort_values('dist').drop_duplicates('zid')
agg = j.groupby('name').agg(flats_now=('flats_now', 'sum'), flats_more=('flats_more', 'sum'))
front = j[j.dist <= P['front_m']].groupby('name').agg(front_current=('current', 'sum'), front_allowed=('allowed', 'sum'), front_land=('land', 'sum'))
av = av.merge(agg, on='name', how='left').merge(front, on='name', how='left').fillna(0)
av['km'] = av.length / 1000
av['trips_more'] = av.flats_more * P['peak_car_trips_per_flat']
av['load_more_pct'] = 100 * av.trips_more / av.cap
av['front_far'] = av.front_current / av.front_land.replace(0, np.nan)          # built floor area / land, facing lots
av['front_used_pct'] = 100 * av.front_current / av.front_allowed.replace(0, np.nan)

# realised densification signals
tall = b[b.lv >= 8].copy(); tall['geometry'] = tall.representative_point()
t = gpd.sjoin_nearest(tall[['bid', 'geometry']], av[['name', 'geometry']], max_distance=P['front_m'])
sat = pd.read_csv('data/mapping/cambios_satelite.csv')
sat = gpd.GeoDataFrame(sat, geometry=gpd.points_from_xy(sat.lon, sat.lat), crs=4326).to_crs(UTM)
s = gpd.sjoin_nearest(sat[['tipo', 'geometry']], av[['name', 'geometry']], max_distance=150)
av = av.merge(t.groupby('name').size().rename('towers8'), on='name', how='left').merge(
    s.groupby('name').size().rename('sat_flags'), on='name', how='left').fillna({'towers8': 0, 'sat_flags': 0})
av['towers8_per_km'] = av.towers8 / av.km

out = av[['name', 'CLASIF', 'km', 'lanes', 'lanes_src', 'cap', 'front_far', 'front_used_pct', 'towers8', 'towers8_per_km',
          'sat_flags', 'flats_now', 'flats_more', 'trips_more', 'load_more_pct']].sort_values('load_more_pct', ascending=False)
import os; os.makedirs('data/sim', exist_ok=True)
out.round(2).to_csv('data/sim/corredores.csv', index=False)
json.dump(P, open('data/sim/parametros.json', 'w'), indent=1)
big = out[out.km >= 0.8]
pd.set_option('display.width', 220)
print('\nAvenues (>= 0.8 km in the study area), ranked by realised densification of facing lots (built floor area / land):')
print(big.sort_values('front_far', ascending=False).round(2).head(15).to_string(index=False))
print('\nRanked by added rush-hour load if the catchment builds out to zoning (% of capacity):')
print(big.round(1).head(15)[['name', 'lanes', 'lanes_src', 'flats_now', 'flats_more', 'trips_more', 'load_more_pct']].to_string(index=False))
