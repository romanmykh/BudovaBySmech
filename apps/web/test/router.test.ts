import { describe, it, expect } from 'vitest';
import { houseBoard, contactorMotor, reversingMotor, TEMPLATES } from '@budova/engine';
import { routeAll, boxOf } from '../src/canvas/geometry.js';

/** Does a polyline pass through the body of a device it does not end on? */
function crossesBodies(pts: { x: number; y: number }[], boxes: { id: string; x: number; y: number; w: number; h: number }[], ends: string[]): string[] {
  const hits: string[] = [];
  for (const b of boxes) {
    if (ends.includes(b.id)) continue;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1]!;
      const q = pts[i]!;
      const x1 = Math.min(p.x, q.x), x2 = Math.max(p.x, q.x), y1 = Math.min(p.y, q.y), y2 = Math.max(p.y, q.y);
      if (x2 > b.x + 1 && x1 < b.x + b.w - 1 && y2 > b.y + 1 && y1 < b.y + b.h - 1) {
        hits.push(b.id);
        break;
      }
    }
  }
  return hits;
}

/** Length along which two polylines run closer than `gap` to each other. */
function closeRun(a: { x: number; y: number }[], b: { x: number; y: number }[], gap: number): number {
  let sum = 0;
  for (let i = 1; i < a.length; i++) {
    for (let j = 1; j < b.length; j++) {
      const a0 = a[i - 1]!, a1 = a[i]!, b0 = b[j - 1]!, b1 = b[j]!;
      const span = (p: number, q: number, r: number, s: number) =>
        Math.max(0, Math.min(Math.max(p, q), Math.max(r, s)) - Math.max(Math.min(p, q), Math.min(r, s)));
      if (a0.y === a1.y && b0.y === b1.y && Math.abs(a0.y - b0.y) < gap) sum += span(a0.x, a1.x, b0.x, b1.x);
      if (a0.x === a1.x && b0.x === b1.x && Math.abs(a0.x - b0.x) < gap) sum += span(a0.y, a1.y, b0.y, b1.y);
    }
  }
  return sum;
}

describe('conductor routing', () => {
  for (const build of [houseBoard, contactorMotor, reversingMotor]) {
    it(`keeps conductors off device bodies in ${build.name}`, () => {
      const p = build();
      const t0 = performance.now();
      const routes = routeAll(p.components, p.wires);
      const ms = performance.now() - t0;
      const boxes = p.components.map((c) => ({ id: c.id, ...boxOf(c) }));
      let bad = 0;
      for (const w of p.wires) {
        const pts = routes.get(w.id)!;
        expect(pts.length).toBeGreaterThanOrEqual(2);
        // every segment is horizontal or vertical
        for (let i = 1; i < pts.length; i++) expect(pts[i]!.x === pts[i - 1]!.x || pts[i]!.y === pts[i - 1]!.y).toBe(true);
        bad += crossesBodies(pts, boxes, [w.from.comp, w.to.comp]).length;
      }
      console.log(build.name, p.wires.length, 'wires', ms.toFixed(1), 'ms, crossings', bad);
      expect(bad).toBe(0);
    });
  }
  it('keeps conductors that share no terminal off each other', () => {
    for (const t of TEMPLATES) {
      const p = t.build();
      const routes = routeAll(p.components, p.wires);
      const ends = (w: (typeof p.wires)[number]) => [`${w.from.comp}:${w.from.terminal}`, `${w.to.comp}:${w.to.terminal}`];
      let total = 0;
      for (let i = 0; i < p.wires.length; i++) {
        for (let j = i + 1; j < p.wires.length; j++) {
          const wa = p.wires[i]!;
          const wb = p.wires[j]!;
          // Two conductors on one terminal necessarily leave it together.
          if (ends(wa).some((e) => ends(wb).includes(e))) continue;
          total += closeRun(routes.get(wa.id)!, routes.get(wb.id)!, 6);
        }
      }
      // Only short unavoidable stretches next to closely spaced terminals.
      expect(total, t.id).toBeLessThan(120);
    }
  });
  it('routes every template quickly', () => {
    for (const t of TEMPLATES) {
      const p = t.build();
      const t0 = performance.now();
      routeAll(p.components, p.wires);
      expect(performance.now() - t0).toBeLessThan(400);
    }
  });
});
