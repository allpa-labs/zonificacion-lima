"""Download Sentinel-2 L2A crops (10 m bands) over the study area for change detection.

Source: Copernicus Sentinel-2 via the Earth Search STAC catalogue (AWS Open Data). Copernicus data is free
and open for any use, with attribution ("Contains modified Copernicus Sentinel data <year>").
Writes data/raw/s2/<date>.tif (bands B02 B03 B04 B08 + SCL scene classification resampled to 10 m).
"""
import json, os, sys, requests, numpy as np, rasterio
from rasterio.windows import from_bounds
from rasterio.warp import transform_bounds
from rasterio.enums import Resampling

BBOX = (-77.085, -12.117, -77.002, -12.058)
SCENES = sys.argv[1:] or ['S2A_18LTM_20220405_0_L2A', 'S2C_18LTM_20260414_0_L2A',   # same season, 4 years apart
                          'S2C_18LTM_20260104_0_L2A', 'S2C_18LTM_20260613_0_L2A']  # confirm: change persists, winter shadows
BANDS = ['blue', 'green', 'red', 'nir', 'scl']
os.makedirs('data/raw/s2', exist_ok=True)
for sid in SCENES:
    it = requests.get(f'https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/{sid}', timeout=60).json()
    out = f"data/raw/s2/{it['properties']['datetime'][:10]}.tif"
    if os.path.exists(out): print('have', out); continue
    arrs, prof = [], None
    for b in BANDS:
        with rasterio.open(it['assets'][b]['href']) as src:
            bb = transform_bounds('EPSG:4326', src.crs, *BBOX)
            if prof is None:
                w = from_bounds(*bb, src.transform).round_offsets().round_lengths()
                prof = dict(driver='GTiff', crs=src.crs, transform=src.window_transform(w), width=int(w.width),
                            height=int(w.height), count=len(BANDS), dtype='uint16', compress='deflate')
                ref = bb
            w = from_bounds(*ref, src.transform)
            arrs.append(src.read(1, window=w, out_shape=(prof['height'], prof['width']), resampling=Resampling.nearest))
    with rasterio.open(out, 'w', **prof) as dst:
        for i, a in enumerate(arrs, 1): dst.write(a.astype('uint16'), i)
        dst.update_tags(scene=sid, source='Copernicus Sentinel-2 L2A via Earth Search (AWS Open Data)')
    print('wrote', out, prof['width'], 'x', prof['height'])
