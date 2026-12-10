import re, sys, json, html
t = open(sys.argv[1], encoding='utf-8', errors='ignore').read()
rows = re.findall(r'<tr class="wpdt-cell-row[^>]*>(.*?)</tr>', t, re.S)
out = []
for r in rows:
    cells = re.findall(r'<td[^>]*data-cell-id="([A-Z]+)\d+"[^>]*>(.*?)</td>', r, re.S)
    rec = {}
    for col, c in cells:
        links = re.findall(r'href="([^"]+)"[^>]*data-link-text="([^"]*)"', c)
        text = ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', c)).split())
        rec[col] = {'text': text, 'links': links}
    out.append(rec)
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
# header-ish rows
for i, r in enumerate(out[:4]): print(i, {k: v['text'][:40] for k, v in r.items()})
