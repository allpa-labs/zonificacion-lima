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
xs = np.arange(BBOX[0], BBOX[2], STEP); ys = np.arange(BBOX[1], BBOX[3], STEP)
for n, x in enumerate(xs):
    for y in ys: get((x, y, min(x + STEP, BBOX[2]), min(y + STEP, BBOX[3])))
    print(f'{n + 1}/{len(xs)} columns, {len(seen)} photos', flush=True)
os.makedirs('data/raw/mapillary', exist_ok=True)
json.dump(list(seen.values()), open('data/raw/mapillary/images.json', 'w'))
