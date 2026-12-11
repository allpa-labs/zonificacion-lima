"""Download Mapillary photo locations (not the photos) over the study area, to measure street-photo coverage.

Needs a Mapillary client token. In the cloud session the network proxy adds it; elsewhere set MAPILLARY_TOKEN.
Mapillary imagery is CC BY-SA 4.0 and may be used to map in OpenStreetMap. We store only id, date, position,
direction and panorama flag, in data/raw/mapillary/images.json (not committed).
"""
import json, os, time, requests, numpy as np
BBOX = (-77.085, -12.117, -77.002, -12.058)
STEP = 0.005
tok = os.environ.get('MAPILLARY_TOKEN')
H = {'Authorization': f'OAuth {tok}'} if tok else {}
F = 'id,captured_at,computed_geometry,geometry,compass_angle,computed_compass_angle,is_pano'
seen = {}
def get(b, depth=0):
    for k in range(4):
        try:
            r = requests.get('https://graph.mapillary.com/images', headers=H, timeout=90,
                             params={'bbox': ','.join(f'{v:.5f}' for v in b), 'limit': 2000, 'fields': F})
            if r.status_code == 200: break
        except requests.RequestException: pass
        time.sleep(2 ** k)
    else: raise SystemExit(f'failed {b}: {r.status_code} {r.text[:200]}')
    d = r.json().get('data', [])
    if len(d) >= 2000 and depth < 4:   # cell is full: split in four
        x0, y0, x1, y1 = b; xm, ym = (x0 + x1) / 2, (y0 + y1) / 2
        for q in [(x0, y0, xm, ym), (xm, y0, x1, ym), (x0, ym, xm, y1), (xm, ym, x1, y1)]: get(q, depth + 1)
        return
    for i in d:
        g = i.get('computed_geometry') or i.get('geometry')
        seen[i['id']] = {'id': i['id'], 't': i.get('captured_at'), 'lon': g['coordinates'][0], 'lat': g['coordinates'][1],
                         'dir': i.get('computed_compass_angle', i.get('compass_angle')), 'pano': bool(i.get('is_pano'))}
OUT = 'data/raw/mapillary/images.json'
os.makedirs('data/raw/mapillary', exist_ok=True)
done_f = OUT + '.cells'   # checkpoint: finished cells, so a stopped run resumes where it left off
done = set(open(done_f).read().split()) if os.path.exists(done_f) else set()
if os.path.exists(OUT): seen.update({i['id']: i for i in json.load(open(OUT))})
cells = [(x, y, min(x + STEP, BBOX[2]), min(y + STEP, BBOX[3]))
         for x in np.arange(BBOX[0], BBOX[2], STEP) for y in np.arange(BBOX[1], BBOX[3], STEP)]
cells = [c for c in cells if f'{c[0]:.4f},{c[1]:.4f}' not in done]
from concurrent.futures import ThreadPoolExecutor
def run(c): get(c); return c
with ThreadPoolExecutor(6) as ex:
    for n, c in enumerate(ex.map(run, cells), 1):
        done.add(f'{c[0]:.4f},{c[1]:.4f}')
        if n % 10 == 0 or n == len(cells):
            json.dump(list(seen.values()), open(OUT, 'w')); open(done_f, 'w').write('\n'.join(done))
            print(f'{n}/{len(cells)} cells, {len(seen)} photos', flush=True)
