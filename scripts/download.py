"""Download IMP ArcGIS layers for the study area as GeoJSON (EPSG:4326)."""
import json, urllib.request, urllib.parse, sys, pathlib
import geopandas as gpd
ORG = "https://services5.arcgis.com/bHvzrGGxW8wP6Utm/arcgis/rest/services"
OUT = pathlib.Path("data/study"); OUT.mkdir(parents=True, exist_ok=True)

def query(layer_url, params):
    feats, offset = [], 0
    while True:
        p = dict(params, f="geojson", outSR=4326, outFields="*", resultOffset=offset,
                 resultRecordCount=2000)
        data = urllib.parse.urlencode(p).encode()
        with urllib.request.urlopen(urllib.request.Request(layer_url + "/query", data=data), timeout=180) as r:
            d = json.load(r)
        if "error" in d: raise RuntimeError(d["error"])
        fs = d.get("features", []); feats += fs
        if len(fs) < 2000 and not d.get("properties", {}).get("exceededTransferLimit"): break
        offset += len(fs)
    return {"type": "FeatureCollection", "features": feats}

def save(name, fc):
    (OUT / f"{name}.geojson").write_text(json.dumps(fc, ensure_ascii=False))
    print(f"{name}: {len(fc['features'])} features")

STUDY = ["MAGDALENA DEL MAR", "JESUS MARIA", "SAN ISIDRO"]
NEIGH = ["LINCE", "PUEBLO LIBRE", "SAN MIGUEL", "MIRAFLORES", "SAN BORJA", "SURQUILLO", "LIMA", "LA VICTORIA", "BREÑA"]

# 1. Districts
d = query(f"{ORG}/Distrito_IMP/FeatureServer/0", {"where": "1=1"})
save("distritos_lima", d)
gdf = gpd.GeoDataFrame.from_features(d["features"], crs=4326)
print(sorted(gdf.NOMBDIST.unique()))
area = gdf[gdf.NOMBDIST.isin(STUDY + NEIGH)]
study = gdf[gdf.NOMBDIST.isin(STUDY)]
# envelope: study districts buffered ~400 m (so we capture the other side of boundary avenues)
env = study.to_crs(32718).buffer(400).to_crs(4326).total_bounds
geom = {"xmin": env[0], "ymin": env[1], "xmax": env[2], "ymax": env[3], "spatialReference": {"wkid": 4326}}
spatial = {"geometry": json.dumps(geom), "geometryType": "esriGeometryEnvelope", "inSR": 4326,
           "spatialRel": "esriSpatialRelIntersects", "where": "1=1"}
json.dump({"bbox": list(env)}, open(OUT / "bbox.json", "w"))

layers = {
  "zonificacion": "Zonficacion_Urbana_Vigente_LM_Vista_Pública/FeatureServer/0",
  "alturas_maximas": "Alturas_Máximas_de_Edificación/FeatureServer/20",
  "cambios_zonif_ordenanzas": "Limite_Ordenanzas_Cambio_Zonificacion/FeatureServer/0",
  "cambios_zonif_especificos": "D_1501_Cambio_especifico_zonificacion/FeatureServer/0",
  "sistema_vial": "SISTEMA_VIAL_METROPOLITANO/FeatureServer/4",
  "secciones_viales": "SECCIONES_VIALES/FeatureServer/0",
  "manzanas": "Manzanas_LM/FeatureServer/2",
  "microzonif_sismica": "Microzonificación_Sísmica___CISMID/FeatureServer/302",
  "altura_edificaciones": "Altura_de_Edificaciones/FeatureServer/10",
  "atn": "ATNS_LIMA_2023/FeatureServer/210",
}
for name, path in layers.items():
    try: save(name, query(f"{ORG}/{urllib.parse.quote(path, safe='/')}", spatial))
    except Exception as e: print("!!", name, e)
