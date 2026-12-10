"""Where three districts meet: compare the rules that apply in a 250 m circle around each tripoint,
and test lots near the San Isidro / Magdalena line (limit disputed since 2015) under the other district's rules.
Writes data/tripoints.json and data/tripoints_summary.csv."""
import itertools, json, sys
import geopandas as gpd, pandas as pd
from shapely.geometry import LineString, Point
sys.path.insert(0, 'scripts')
from engine import load_assigned, estimate, formula_floors, UTM, S, RULES

R = 250            # circle radius, m
ACROSS = 30        # two polygons in different districts this close face each other (street between)
STUDY = {'SAN ISIDRO', 'JESUS MARIA', 'MAGDALENA DEL MAR'}

z, d, plan, roads = load_assigned()
dg = d.set_index('NOMBDIST').geometry
osm = json.load(open('data/raw/osm/streets.json'))
st = gpd.GeoDataFrame(
    [{'n': e['tags']['name'], 'geometry': LineString([(p['lon'], p['lat']) for p in e['geometry']])}
     for e in osm['elements'] if e['type'] == 'way' and len(e.get('geometry', [])) > 1 and e['tags'].get('name')
     and not e['tags']['name'].startswith('Ciclov')], crs=4326).to_crs(UTM)
ext = z.union_all().convex_hull


def street_at(pt, maxd=40):
    s = st[st.distance(pt) < maxd]
    return None if s.empty else s.loc[s.distance(pt).idxmin(), 'n']


def rules_of(dist, rb):
    """Short, comparable descriptors of each district's rules."""
    D = {'JESUS MARIA': 'Jesús María', 'MAGDALENA DEL MAR': 'Magdalena del Mar'}.get(dist)
    DR = RULES['districts'].get(D) if D else None
    if rb == 'OTHER':
        return dict(rulebook='sin codificar', setback=None, neighbour='?', tolerance='?')
    if rb == 'SI':
        return dict(rulebook='RIN 523-MSI + Plano de Alturas', setback=5, neighbour='edificio existente',
                    tolerance='lote < 90% del mínimo baja un escalón (art. 5.2)')
    base = 'Ord. 1076-MML (ATN II)' if rb == 'ATN2' else 'Ord. 950-MML + Plano de Alturas (ATN III)'
    if DR:
        return dict(rulebook=base + ' + ' + DR['sources']['local'].split(' (')[0], setback=DR['setbacks']['avenida'],
                    neighbour={'normative': 'zonificación vecina', 'existing': 'edificio existente'}[DR['neighbour']],
                    tolerance=f"{int(DR['lot_tolerance']*100)}% menos del lote mínimo" if DR['lot_tolerance'] else 'ninguna')
    return dict(rulebook=base, setback=None, neighbour='ninguna general', tolerance='ninguna')


# tripoints inside the zoning extent
names = [n for n in dg.index if dg[n].intersects(ext)]
tps = []
for a, b, c in itertools.combinations(names, 3):
    i = dg[a].buffer(15).intersection(dg[b].buffer(15)).intersection(dg[c].buffer(15))
    if not i.is_empty: tps.append(((a, b, c), i.centroid))

out, rows = [], []
for trio, pt in tps:
    circ = pt.buffer(R)
    zc = z[z.intersects(circ)].copy()
    per = {}
    for n in trio:
        s = zc[zc.dist == n]
        ar = s.intersection(circ).area
        top = ar.groupby(s.simb_zoni).sum().sort_values(ascending=False)
        rb = s.rb.mode().iloc[0] if len(s) else 'OTHER'
        per[n] = dict(rb=rb, zones={k: int(round(100 * v / ar.sum())) for k, v in top.head(4).items()} if len(s) else {},
                      tb=[None if pd.isna(x) else int(x) for x in (s.tbase.min(), s.tbase.max())],
                      tm=None if s.tmax.isna().all() else int(s.tmax.max()), **rules_of(n, rb))
    # facing pairs across a district line
    pairs = []
    zi = zc.reset_index(drop=True)
    for i, j in itertools.combinations(range(len(zi)), 2):
        A, B = zi.loc[i], zi.loc[j]
        if A.dist == B.dist or A.dist not in trio or B.dist not in trio: continue
        if A.geometry.distance(B.geometry) > ACROSS: continue
        mid = A.geometry.centroid.interpolate(0) if False else LineString([A.geometry.representative_point(), B.geometry.representative_point()]).interpolate(0.5, normalized=True)
        gap = None if pd.isna(A.tmax) or pd.isna(B.tmax) else abs(int(A.tmax) - int(B.tmax))
        pairs.append(dict(a=A.dist, za=A.simb_zoni, ta=None if pd.isna(A.tmax) else int(A.tmax),
                          b=B.dist, zb=B.simb_zoni, tb=None if pd.isna(B.tmax) else int(B.tmax),
                          gap=gap, zdiff=A.simb_zoni != B.simb_zoni, rbdiff=A.rb != B.rb, street=street_at(mid), mid=mid))
    P = pd.DataFrame(pairs)
    # same zone code, different max heights
    same = []
    for code, g in zc[zc.dist.isin(trio) & zc.tmax.notna()].groupby('simb_zoni'):
        h = g.groupby('dist').tmax.max()
        if len(h) > 1 and h.max() != h.min(): same.append(dict(code=code, by={k: int(v) for k, v in h.items()}))
    # the same avenue, different formula heights (setback r differs by district)
    av = []
    near = roads[roads.distance(pt) < 60]
    for _, r in near.sort_values('w', ascending=False).drop_duplicates('NOMBRE').head(2).iterrows():
        front = zc[zc.distance(r.geometry) < 25]
        uses = front[(front.tflag == 'formula') | ((front.rb == 'ATN2') & (front.simb_zoni == 'RDA') & (front.road_w > 20))]
        sides = [n for n in trio if per[n]['rb'] != 'OTHER' and n in set(uses.dist)]
        f = {n: formula_floors(r.w, per[n]['rb'], n) for n in sides}
        if len(f) > 1 and len(set(f.values())) > 1:
            av.append(dict(road=(str(r.TIPO_VIA or '') + ' ' + str(r.NOMBRE or '')).strip().title(), w=r.w, by=f))
    # zoning polygons that straddle the district line
    strad = 0
    for _, r in zc.iterrows():
        g = r.geometry
        own = dg.get(r.dist)
        if own is None: continue
        off = g.difference(own.buffer(1)).area
        if off >= 150 and off / g.area >= 0.15: strad += 1
    conflicts = []
    if not P.empty:
        k = P[P.gap.notna()].copy()
        k['key'] = k.apply(lambda r: tuple(sorted([(r.a, r.za, r.ta), (r.b, r.zb, r.tb)])) + (r.street,), axis=1)
        k = k.sort_values('gap', ascending=False).drop_duplicates('key')
        for _, r in k.head(3).iterrows():
            if r.gap >= 2: conflicts.append(dict(kind='gap', a=r.a, za=r.za, ta=r.ta, b=r.b, zb=r.zb, tb=r.tb, gap=int(r.gap), street=r.street))
    pl = gpd.GeoSeries([pt], crs=UTM).to_crs(4326).iloc[0]
    item = dict(trio=list(trio), lon=round(pl.x, 6), lat=round(pl.y, 6), r=R, per=per, conflicts=conflicts, same_code=same, avenues=av,
                n_pairs=len(P), zdiff=int(P.zdiff.sum()) if len(P) else 0, rbdiff=int(P.rbdiff.sum()) if len(P) else 0,
                gap2=int((P.gap >= 2).sum()) if len(P) else 0, known=int(P.gap.notna().sum()) if len(P) else 0,
                maxgap=int(P.gap.max()) if len(P) and P.gap.notna().any() else None, straddle=strad,
                coded=sum(per[n]['rb'] != 'OTHER' for n in trio), study=len(STUDY & set(trio)))
    out.append(item)
    rows.append(dict(trio=' / '.join(trio), coded=item['coded'], pairs=item['n_pairs'], zone_differs=item['zdiff'], rulebook_differs=item['rbdiff'],
                     known=item['known'], gap2=item['gap2'], maxgap=item['maxgap'], same_code=len(same), avenue_formula=len(av), straddle=strad,
                     lon=item['lon'], lat=item['lat']))

# what-if: lots near the San Isidro / Magdalena line under the other district's rules
SI, MAG = dg['SAN ISIDRO'], dg['MAGDALENA DEL MAR']
line = SI.boundary.intersection(MAG.buffer(5))
band = z[z.intersects(line.buffer(300)) & z.dist.isin(['SAN ISIDRO', 'MAGDALENA DEL MAR'])].copy()
def rg(a, b): return f"{int(a)}" if int(a) == int(b) else f"{int(a)}–{int(b)}"


def swap(r):
    if r.dist == 'SAN ISIDRO':   # would be Magdalena: ATN III part of Magdalena uses Ord. 950 + same heights plan
        rb2, d2 = 'MAG3', 'MAGDALENA DEL MAR'
    else:
        rb2, d2 = 'SI', 'SAN ISIDRO'
    return pd.Series(estimate(r.simb_zoni, rb2, r.plan_code, r.road_w, d2), index=['tb2', 'tm2', 'tf2'])
band[['tb2', 'tm2', 'tf2']] = band.apply(swap, axis=1)
ok = band[band.tbase.notna() & band.tb2.notna()]
chg = ok[(ok.tbase != ok.tb2) | (ok.tmax != ok.tm2)]
wi = dict(polys=len(band), comparable=len(ok), changed=len(chg),
          by_code=chg.groupby(['dist', 'simb_zoni']).apply(lambda g: dict(n=len(g), now=rg(g.tbase.min(), g.tmax.max()),
                                                                              other=rg(g.tb2.min(), g.tm2.max()))).to_dict(),
          streets=sorted({s for s in (street_at(p, 15) for p in line.interpolate(range(0, int(line.length), 25))) if s}))
wi['by_code'] = {f'{k[0]}|{k[1]}': v for k, v in wi['by_code'].items()}

json.dump(dict(tripoints=out, whatif_si_mag=wi), open('data/tripoints.json', 'w'), ensure_ascii=False, indent=1, default=str)
pd.DataFrame(rows).sort_values(['coded', 'gap2'], ascending=False).to_csv('data/tripoints_summary.csv', index=False)
print(pd.DataFrame(rows).sort_values(['coded', 'gap2'], ascending=False).drop(columns=['lon', 'lat']).to_string())
print(json.dumps(wi, ensure_ascii=False, indent=1))
