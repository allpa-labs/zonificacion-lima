"""Digitize the IMP 'Plano de Alturas de Edificación — San Isidro / Magdalena (parcial), ATN III' (Feb 2024).
Extracts colour-filled vector polygons, maps legend colours to floor limits, georeferences them with the
plan's 1 km UTM grid and a best-fit shift against IMP blocks (Manzanas_LM)."""
import pymupdf as fitz, geopandas as gpd, numpy as np, json, sys
from shapely.geometry import Polygon
from shapely.ops import unary_union
from shapely.validation import make_valid

LEGEND = {  # fill colour (rounded) -> (code, floors, label)
 (1.0, 1.0, 0.0): ('3', 3, '3 pisos'), (1.0, 0.749, 0.0): ('4', 4, '4 pisos'), (0.0, 1.0, 1.0): ('5', 5, '5 pisos'),
 (0.0, 0.867, 0.647): ('6', 6, '6 pisos'), (1.0, 0.498, 0.0): ('7', 7, '7 pisos'), (0.0, 0.647, 0.867): ('8', 8, '8 pisos'),
 (0.867, 0.0, 0.0): ('10', 10, '10 pisos'), (0.867, 0.431, 0.757): ('12', 12, '12 pisos'), (0.0, 0.361, 0.722): ('15', 15, '15 pisos'),
 (0.569, 0.259, 0.161): ('1.5(a+r)', None, '1.5 (a+r)'), (0.863, 0.863, 0.863): ('entorno', None, 'Alturas de conformidad con entorno'),
 (0.867, 0.0, 0.431): ('existente', None, 'Altura máxima según edificaciones existentes'),
}
GRID_X0, GRID_Y0, STEP = 383.52, 153.48, 283.44   # pdf points; STEP = 1000 m
N0 = 8664000
pg = fitz.open('data/raw/planos/san_isidro_alturas_2024.pdf')[0]
LEG_BOX = (250, 940, 440, 1520)   # skip legend swatches
polys = []
for d in pg.get_drawings():
    f = d.get('fill')
    if not f: continue
    key = tuple(round(c, 3) for c in f)
    if key not in LEGEND: continue
    r = d['rect']
    if LEG_BOX[0] < r.x0 < LEG_BOX[2] and LEG_BOX[1] < r.y0 < LEG_BOX[3]: continue
    pts = []
    for it in d['items']:
        if it[0] == 'l': pts += [it[1], it[2]]
        elif it[0] == 'c': pts += [it[1], it[4]]
        elif it[0] == 're': R = it[1]; pts += [R.tl, R.tr, R.br, R.bl]
        elif it[0] == 'qu': Q = it[1]; pts += [Q.ul, Q.ur, Q.lr, Q.ll]
    if len(pts) < 3: continue
    p = make_valid(Polygon([(q.x, q.y) for q in pts]))
    if p.area < 2: continue
    polys.append((key, p))
print('filled polygons:', len(polys))

def to_utm(geom, E0, dx=0, dy=0):
    from shapely import affinity
    s = 1000 / STEP
    # x' = E0 + (x - X0)*s ; y' = N0 - (y - Y0)*s
    return affinity.affine_transform(geom, [s, 0, 0, -s, E0 - GRID_X0 * s + dx, N0 + GRID_Y0 * s + dy])

# Georeference: easting origin and datum shift found by scripts/georef_refine.py
G = json.load(open('data/si_alturas_georef.json'))
def to_utm_fit(geom):
    from shapely import affinity
    k = 1000 / STEP
    return affinity.affine_transform(geom, [k, 0, 0, -k, G['ex'] - GRID_X0 * k, N0 + GRID_Y0 * k + G['dy']])
best = (G['in_blocks'], None)
rows = []
for key, p in polys:
    code, floors, label = LEGEND[key]
    rows.append(dict(alt_code=code, max_floors=floors, alt_label=label, geometry=to_utm_fit(p)))
g = gpd.GeoDataFrame(rows, crs=32718)
g = g.dissolve(by=['alt_code', 'alt_label'], aggfunc={'max_floors': 'first'}).reset_index().explode(index_parts=False)
g['source'] = 'IMP, Plano de Alturas de Edificación San Isidro–Magdalena (parcial) ATN III, feb. 2024 (Ord. 950-MML y modificatorias); digitalizado'
g['fit_score'] = round(best[0], 3)
g.to_crs(4326).to_file('data/si_alturas_2024.geojson', driver='GeoJSON')
print(g.groupby('alt_label').size())
