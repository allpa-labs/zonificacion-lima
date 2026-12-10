import json, sys, urllib.request, urllib.parse
ORG = "https://services5.arcgis.com/bHvzrGGxW8wP6Utm/arcgis/rest/services"
def get(u):
    with urllib.request.urlopen(u, timeout=60) as r: return json.load(r)
for name in sys.argv[1:]:
    base = f"{ORG}/{urllib.parse.quote(name)}/FeatureServer"
    try: svc = get(base + "?f=json")
    except Exception as e: print("!!", name, e); continue
    for L in svc.get("layers", []):
        lu = f"{base}/{L['id']}"
        m = get(lu + "?f=json")
        try: n = get(lu + "/query?where=1%3D1&returnCountOnly=true&f=json").get("count")
        except Exception: n = "?"
        ed = (m.get("editingInfo") or {}).get("dataLastEditDate")
        import datetime
        ed = datetime.datetime.utcfromtimestamp(ed/1000).date() if ed else None
        print(f"== {name}/{L['id']} '{m.get('name')}' {m.get('geometryType')} n={n} edited={ed} caps={m.get('capabilities')}")
        print("   fields:", ", ".join(f["name"] for f in m.get("fields", []) if f["name"] not in ("OBJECTID","Shape__Area","Shape__Length","GlobalID")))
