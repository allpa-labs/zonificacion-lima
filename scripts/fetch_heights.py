"""Download the 3D-GloBFP tile that covers Lima (grid 261, CC BY 4.0, Che et al. 2024) and clip it to the study area.

Used only to rank buildings for volunteers (scripts/mapping_tasks.py) and in scripts/heights_validate.py.
The ~265 MB zip is deleted after clipping.
GlobalBuildingAtlas (CC BY-NC 4.0), also tested in heights_validate.py, is not downloaded here; see notes/data_check.md.
"""
import pathlib, tempfile, urllib.request, zipfile
import geopandas as gpd
URL = 'https://ndownloader.figshare.com/files/59226995'  # 261_-77.5_-12.5_-76.25_-11.25_PE.zip
BBOX = (-77.0835, -12.1158, -77.0026, -12.0596)
out = pathlib.Path('data/raw/heights'); out.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as t:
    z = pathlib.Path(t) / 'tile.zip'
    urllib.request.urlretrieve(URL, z)
    zipfile.ZipFile(z).extractall(t)
    shp = next(pathlib.Path(t).glob('*.shp'))
    g = gpd.read_file(shp, bbox=BBOX)
    g.to_file(out / 'globfp_lima_moderna.gpkg')
    print(len(g), 'buildings ->', out / 'globfp_lima_moderna.gpkg')
