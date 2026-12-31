// Street names written over the model on a flat canvas, so letters stay the same size and sharp at any distance.
import { layout, shortName, type Chain, type Name, type Pt, type View } from '../names.ts';

const SIZE = [13, 12, 11.5, 11], WEIGHT = [600, 500, 500, 500];
interface Written extends Name { shown: number; on: boolean; turned: boolean }
/** What the scene knows about the view; the rest is measured here. */
export type Sight = Omit<View, 'width' | 'height'>;

export class Lettering {
  list: Chain[] = [];
  private written: Written[] = [];
  private pen: CanvasRenderingContext2D;
  private widths = new Map<string, number>();
  private last = 0;
  private family = '';
  private canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas; this.pen = canvas.getContext('2d')!;
    document.fonts?.ready.then(() => this.widths.clear());
  }
  private font = (rank: number) => `${WEIGHT[rank]} ${SIZE[rank]}px ${(this.family ||= getComputedStyle(document.body).fontFamily)}`;
  private width = (n: string, rank: number) => { const k = rank + n; let w = this.widths.get(k); if (w === undefined) { this.pen.font = this.font(rank); w = this.pen.measureText(shortName(n)).width; this.widths.set(k, w); } return w; };

  /** Draw one frame. True while there is more to do: a name still fading, or a choice put off to keep the motion smooth. */
  draw(sight: Sight, o: { w: number; h: number; dpr: number; ink: string; paper: string; still: boolean }): boolean {
    const { canvas, pen } = this, now = performance.now(), W = Math.round(o.w * o.dpr), H = Math.round(o.h * o.dpr);
    const due = o.still || now - this.last > 140; let more = !due;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    if (due) {
      this.last = now;
      const next = layout(this.list, { ...sight, width: this.width, height: (r) => SIZE[r] }, this.written.filter((k) => k.on)), same = (a: Name, b: Name) => a.n === b.n && Math.hypot(a.x - b.x, a.y - b.y) < 4;
      const gone = this.written.filter((k) => !next.some((q) => same(q, k)));
      this.written = [...gone.map((k) => ({ ...k, on: false })), ...next.map((q) => { const k = this.written.find((e) => same(q, e)); return { ...q, on: true, shown: k?.shown ?? 0, turned: k?.turned ?? false }; })];
    }
    pen.setTransform(o.dpr, 0, 0, o.dpr, 0, 0); pen.clearRect(0, 0, o.w, o.h); pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round'; pen.strokeStyle = o.paper; pen.fillStyle = o.ink;
    for (const k of this.written) {
      k.shown = o.still ? +k.on : Math.max(0, Math.min(1, k.shown + (k.on ? 0.12 : -0.16))); if (k.shown !== +k.on) more = true;
      if (!k.shown) continue;
      const a: Pt = sight.screen(...k.a), b: Pt = sight.screen(...k.b); let t = Math.atan2(b[1] - a[1], b[0] - a[0]);
      // upright, and not flapping when the street runs straight up the screen
      if (Math.cos(t) * (k.turned ? -1 : 1) < -0.06) k.turned = !k.turned; if (k.turned) t += Math.PI;
      const strong = k.n === sight.first;
      pen.save(); pen.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pen.rotate(t); pen.font = this.font(k.rank);
      pen.globalAlpha = k.shown * (sight.first && !sight.quiet && !strong ? 0.35 : 1); pen.lineWidth = 3.5; const text = shortName(k.n); pen.strokeText(text, 0, 0.5);
      pen.globalAlpha *= strong || k.rank === 0 ? 0.95 : 0.78; pen.fillText(text, 0, 0.5); pen.restore();
    }
    this.written = this.written.filter((k) => k.on || k.shown > 0);
    return more;
  }
  /** What is written now, for tests and tools. */
  get names(): string[] { return this.written.filter((k) => k.on).map((k) => k.n); }
}
