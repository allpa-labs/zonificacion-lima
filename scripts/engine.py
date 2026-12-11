"""Shared rules engine: assigns a rulebook to each zoning polygon and estimates its height.
Typical case = a 300 m² reference lot on a local street, no bonus. Max = the largest height the rules allow
on that polygon (big lot, bonuses, 1.5(a+r) where the road width is known).
The browser (app/src/domain/engine.ts) carries the full interactive version of the same logic."""
import json, re
import geopandas as gpd, numpy as np, pandas as pd

S, UTM = 'data/study/', 32718
RULES = json.load(open('data/rules.json'))
DIST_RB = {'JESUS MARIA': 'ATN2', 'LINCE': 'ATN2', 'PUEBLO LIBRE': 'ATN2', 'BREÑA': 'ATN2', 'SAN MIGUEL': 'ATN2',
           'SURQUILLO': 'ATN2', 'LA VICTORIA': 'ATN2', 'SAN LUIS': 'ATN2', 'SAN ISIDRO': 'SI'}
RB_LABEL = {'ATN2': 'ATN II · Ord. 1076-MML', 'SI': 'San Isidro · RIN 523-MSI + Plano de Alturas',
            'MAG3': 'ATN III · Ord. 950-MML + Plano de Alturas', 'OTHER': 'Sin codificar'}
FORMULA_FLOOR_M = 3.0


def road_widths():
    v = gpd.read_file(S + 'sistema_vial.geojson').to_crs(UTM)
    def w(r):
        if r.SECC_TOTAL and r.SECC_TOTAL > 0: return float(r.SECC_TOTAL), 'sección'
        m = re.search(r'=\s*([\d]+[,.]?\d*)', str(r.TRAMO_VIAL))
        if m: return float(m.group(1).replace(',', '.')), 'tramo'
        m = re.findall(r'([\d]+[,.]?\d*)', str(r.SECC_RAN_T))
        if m: return float(m[0].replace(',', '.')), 'rango (mínimo)'
        return None, None
    v[['w', 'wsrc']] = v.apply(lambda r: pd.Series(w(r)), axis=1)
    return v[v.w.notna() & (v.w > 0)][['NOMBRE', 'TIPO_VIA', 'CLASIF', 'TRAMO_VIAL', 'w', 'wsrc', 'geometry']]


def assign(z, d, atn, plan, roads):
    """z, d, atn, plan, roads: GeoDataFrames in UTM. Adds dist, rb, plan_code, road_w, tbase, tmax, tflag."""
    rp = z.set_geometry(z.representative_point())
    j = gpd.sjoin(rp, d[['NOMBDIST', 'geometry']], predicate='within', how='left')
    z['dist'] = j[~j.index.duplicated()]['NOMBDIST']
    j = gpd.sjoin(rp, atn[['ATN', 'geometry']], predicate='within', how='left')
    z['atn'] = j[~j.index.duplicated()]['ATN']
    def rb(r):
        if r.dist == 'MAGDALENA DEL MAR':
            return {'II': 'ATN2', 'III': 'MAG3'}.get(r.atn, 'OTHER')
        return DIST_RB.get(r.dist, 'OTHER')
    z['rb'] = z.apply(rb, axis=1)
    # heights plan: code with the largest overlap if it covers >= 30% of the polygon
    ov = gpd.overlay(z[['geometry']].reset_index(names='zid'), plan[['alt_code', 'geometry']], how='intersection', keep_geom_type=True)
    ov['a'] = ov.area
    cover = ov.groupby('zid').a.sum() / z.area
    best = ov.sort_values('a').groupby('zid').last().alt_code
    z['plan_code'] = None
    ok = cover[cover >= 0.30].index
    z.loc[ok, 'plan_code'] = best.reindex(ok)
    # the metropolitan road the polygon fronts most: longest stretch of road within 25 m of it
    zb = z[['geometry']].reset_index(names='zid'); zb['geometry'] = zb.buffer(25)
    rr = roads[['w', 'geometry']].reset_index(names='rid')
    ov2 = gpd.overlay(rr, zb, how='intersection', keep_geom_type=True)
    ov2['len'] = ov2.length
    ov2 = ov2[ov2.len >= 15].sort_values('len').groupby('zid').last()
    z['road_w'] = ov2.w.reindex(z.index)
    z[['tbase', 'tmax', 'tflag']] = z.apply(lambda r: pd.Series(estimate(r.simb_zoni, r.rb, r.plan_code, r.road_w, r.dist)), axis=1)
    return z


SETBACK_DISTRICTS = {'SAN ISIDRO', 'JESUS MARIA', 'MAGDALENA DEL MAR'}   # 5 m on avenues: RIN Anexo 01, Ord. 586-MDJM art. 4, Ord. 031-MDMM art. 12.2


def formula_floors(w, rb, dist=None):
    if w is None or pd.isna(w): return None
    r = 10 if (rb == 'SI' or dist in SETBACK_DISTRICTS) else 0   # 5 m front setback on each side of a metropolitan avenue
    return int(1.5 * (w + r) // FORMULA_FLOOR_M)


REF_LOT = 300


def step_down(code, rb, n):
    """RIN art. 5.2: in San Isidro a residential lot under 90% of the zone's minimum takes the next lower height."""
    if rb != 'SI' or code not in RULES['rulebooks']['SI']['scale']: return n
    minlot = RULES['rulebooks']['SI']['zones'][code]['rows'][0]['lot']
    sc = RULES['rulebooks']['SI']['scale'][code]
    if REF_LOT < 0.9 * minlot and n in sc and sc.index(n) > 0: return sc[sc.index(n) - 1]
    return n


def estimate(code, rb, plan_code, w, dist=None):
    """Returns (typical floors, max floors, flag). flag: plan | table | estimate | formula | none."""
    code = (code or '').strip()
    if rb == 'OTHER' or code not in ('RDB', 'RDM', 'RDA', 'RDMA', 'VT', 'CV', 'CZ', 'CM'):
        return None, None, 'none'
    f = formula_floors(w, rb, dist)
    if rb == 'ATN2':
        if code == 'RDB': return 4, 5, 'table'
        if code == 'RDM': return 6, 8, 'table'
        if code == 'VT': return 6, 7, 'table'   # housing only: RDM height (Cuadro 01 note 2)
        if code == 'RDA': return 8, (f if f and w > 20 else 15), 'table'
        if code == 'CV': return 5, (7 if w and w > 25 else 6 if w and w >= 20 else 5), 'table'
        if code in ('CZ', 'CM'): return (f, f, 'formula') if f else (None, None, 'formula')
        return None, None, 'none'
    # SI and MAG3: heights plan
    if plan_code is not None:
        if plan_code == '1.5(a+r)': return (f, f, 'formula') if f else (None, None, 'formula')
        if str(plan_code).isdigit():
            n = step_down(code, rb, int(plan_code))
            bonus = 7 if (rb == 'MAG3' and code == 'CV') else 10 if (rb == 'MAG3' and code == 'CZ') else n
            # max: a lot at or above the zone's minimum keeps the full plan height (no step-down)
            return n, max(int(plan_code), bonus), 'plan'
        return None, None, 'none'          # 'entorno' / 'existente'
    if code == 'CM': return (f, f, 'formula') if f else (None, None, 'formula')
    if rb == 'SI' and code in RULES['rulebooks']['SI']['interior_estimate']:
        sc = RULES['rulebooks']['SI']['scale'][code]
        return step_down(code, rb, RULES['rulebooks']['SI']['interior_estimate'][code]), sc[-1], 'estimate'
    return None, None, 'none'


def load_assigned(clip=None):
    d = gpd.read_file(S + 'distritos_lima.geojson').to_crs(UTM)
    atn = gpd.read_file(S + 'atn.geojson').to_crs(UTM)
    plan = gpd.read_file('data/si_alturas_2024.geojson').to_crs(UTM)
    roads = road_widths()
    z = gpd.read_file(S + 'zonificacion.geojson').to_crs(UTM)
    z = z[z.simb_zoni.fillna('').str.strip() != ''].copy()
    if clip is not None: z = z[z.intersects(clip)].copy()
    z['simb_zoni'] = z.simb_zoni.str.strip()
    return assign(z, d, atn, plan, roads), d, plan, roads
