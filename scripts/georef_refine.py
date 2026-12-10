"""Fast georeference refinement: rasterize IMP blocks (2 m) and score the fraction of points sampled inside
the plan's height polygons that land on a block."""
import geopandas as gpd, numpy as np, json
from shapely.geometry import Point
from rasterio import features, transform as rtr
src = open('scripts/digitize_si_heights.py').read().split("mz = gpd.read_file")[0]
ns = {}; exec(src, ns)
polys, GX, GY, STEP, N0 = ns['polys'], ns['GRID_X0'], ns['GRID_Y0'], ns['STEP'], ns['N0']
s = 1000 / STEP
mz = gpd.read_file('data/study/manzanas.geojson').to_crs(32718)
xmin, ymin, xmax, ymax = mz.total_bounds; R = 2.0
W, H = int((xmax - xmin) / R) + 1, int((ymax - ymin) / R) + 1
tf = rtr.from_origin(xmin, ymax, R, R)
ras = features.rasterize(((g, 1) for g in mz.geometry), out_shape=(H, W), transform=tf, fill=0, dtype='uint8')
rng = np.random.default_rng(0); pts = []
for _, p in polys:
    n = max(1, int(p.area / 40)); minx, miny, maxx, maxy = p.bounds; k = 0
    while k < n:
        q = Point(rng.uniform(minx, maxx), rng.uniform(miny, maxy))
        if p.contains(q): pts.append((q.x, q.y)); k += 1
P = np.array(pts); print('sample points', len(P))
def score(ex, dy):
    X = ex + (P[:, 0] - GX) * s; Y = N0 - (P[:, 1] - GY) * s + dy
    c = ((X - xmin) / R).astype(int); r = ((ymax - Y) / R).astype(int)
    ok = (c >= 0) & (c < W) & (r >= 0) & (r < H)
    return ras[r[ok], c[ok]].mean() if ok.mean() > 0.5 else 0, ok.mean()
res = sorted(((score(e, d)[0], e, d) for e in range(273500, 276001, 10) for d in range(-800, 601, 10)), reverse=True)
print('top', res[:6])
ex, dy = res[0][1], res[0][2]
fine = sorted(((score(e, d)[0], e, d) for e in np.arange(ex - 10, ex + 10.1, 1) for d in np.arange(dy - 10, dy + 10.1, 1)), reverse=True)
print('fine', fine[:3], 'coverage', score(fine[0][1], fine[0][2])[1])
json.dump({'ex': float(fine[0][1]), 'dy': float(fine[0][2]), 'in_blocks': float(fine[0][0])}, open('data/si_alturas_georef.json', 'w'))
