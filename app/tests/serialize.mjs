// The engine's results reduced to plain JSON, so the old and new engines can be compared.
const keyOf = (c) => [c.z, c.plan, c.rb].join('|');
export function serializeEngine(ctx, zones, lead, a, vis) {
  const o = a.o;
  return {
    ctx: { z: ctx.z, rb: ctx.rb, d: ctx.d, plan: ctx.plan, w: ctx.w, street: ctx.street, bld: ctx.bld ? { id: ctx.bld.id, lv: ctx.bld.lv } : null },
    zones: zones ? zones.map((g) => g.key) : null,
    lead: { key: keyOf(lead.c), moved: !!lead.moved, ownFront: !!lead.ownFront },
    o: {
      lo: o.lo, hi: o.hi, max: o.max, pmax: o.pmax ?? null, flag: o.flag, steps: o.steps,
      colin: o.colin ?? null, colinx: o.colinx ?? null, why: o.why ?? null, minlot: o.minlot ?? null,
      hitIndex: o.table && o.table.hit ? o.table.rows.indexOf(o.table.hit) : null,
    },
    ref: a.ref, needHi: a.needHi, rt: a.rt, v: a.v, vis: vis ?? null,
  };
}
