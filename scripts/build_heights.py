"""Estimated heights for the OpenStreetMap buildings that have no floors, from 3D-GloBFP (CC BY 4.0, Che et al. 2024).

Input:  data/raw/heights/globfp_lima_moderna.gpkg (scripts/fetch_heights.py), app/public/data/data.json (osm),
        app/public/data/osm_todo.json.
Output: app/public/data/heights_est.json  {osm id: metres}, for buildings without floors whose outline is at least
        30% covered by GloBFP footprints; the height is the overlap-weighted mean of those footprints.
Also prints how the estimate compares with the OSM floors × 3 m where both exist (3D-GloBFP underestimates tall
buildings: see notes/data_check.md).
"""
import json, pathlib
import geopandas as gpd
import pandas as pd

MIN_COVER = 0.30
FLOOR_M = 3.0
APP = pathlib.Path('app/public/data')

def outlines(fc):
    g = gpd.GeoDataFrame.from_features(fc['features'], crs=4326)
    g['id'] = g['id'].astype(str)
    return g

def estimate(osm, gf):
    o = osm.to_crs(32718); f = gf.to_crs(32718)
    o['a'] = o.area
    x = gpd.overlay(o[['id', 'a', 'geometry']], f[['Height', 'geometry']], how='intersection', keep_geom_type=True)
    x['w'] = x.area
    s = x.groupby('id').apply(lambda t: pd.Series({'h': (t.Height * t.w).sum() / t.w.sum(), 'cover': t.w.sum() / t.a.iloc[0]}), include_groups=False)
    return s[s.cover >= MIN_COVER]

if __name__ == '__main__':
    gf = gpd.read_file('data/raw/heights/globfp_lima_moderna.gpkg')
    data = json.load(open(APP / 'data.json'))
    todo, osm = outlines(json.load(open(APP / 'osm_todo.json'))), outlines(data['osm'])
    est = estimate(todo, gf)
    out = {i: round(float(h), 1) for i, h in est.h.items()}
    json.dump(out, open(APP / 'heights_est.json', 'w'), separators=(',', ':'))
    print(f'{len(out)} of {len(todo)} buildings without floors get an estimated height -> {APP / "heights_est.json"}')
    chk = estimate(osm, gf).join(osm.set_index('id').lv)
    chk['osm_h'] = chk.lv * FLOOR_M
    for lo, hi in [(1, 3), (4, 6), (7, 12), (13, 99)]:
        t = chk[(chk.lv >= lo) & (chk.lv <= hi)]
        if len(t): print(f'OSM {lo}-{hi} floors: n={len(t)}, median GloBFP/OSM height = {(t.h / t.osm_h).median():.2f}')
