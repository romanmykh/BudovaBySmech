/**
 * Plain-language facts about conductors: where each end lands, the order in
 * which to wire them on site, and which conductors lie under a fingertip.
 */
import { terminalsOf, type Point, type Project, type TerminalRef, type Wire } from '@budova/engine';
import { boxOf } from './geometry.js';

type T = (key: string, opts?: Record<string, unknown>) => string;

/** Name of a device as printed on the drawing: its label, else its kind. */
export function deviceName(project: Project, compId: string, t: T): string {
  const c = project.components.find((x) => x.id === compId);
  if (!c) return '?';
  return c.label || t(`comp.${c.type}`);
}

/** Marking of a terminal as printed on the device ("1", "N", "A1"…). */
export function terminalName(project: Project, end: TerminalRef): string {
  const c = project.components.find((x) => x.id === end.comp);
  if (!c) return end.terminal;
  const def = terminalsOf(c.type, c.props).find((x) => x.id === end.terminal);
  return def?.mark ?? end.terminal;
}

/** "Q1 · 2": device and terminal of one end of a conductor. */
export function endLabel(project: Project, end: TerminalRef, t: T): string {
  return `${deviceName(project, end.comp, t)} · ${terminalName(project, end)}`;
}

/** Reading-order position of a device: top to bottom, then left to right. */
function readingKey(project: Project, compId: string): [number, number] {
  const c = project.components.find((x) => x.id === compId);
  if (!c) return [Infinity, Infinity];
  const b = boxOf(c);
  // Rows 40 px tall, so devices roughly level with each other count as one row.
  return [Math.round(b.y / 40), b.x];
}

function cmp(a: [number, number], b: [number, number]): number {
  return a[0] - b[0] || a[1] - b[1];
}

export interface OrientedWire {
  wire: Wire;
  /** The end to start from on site (the earlier device in reading order). */
  a: TerminalRef;
  b: TerminalRef;
}

/**
 * Every conductor in the order an electrician would install them: device by
 * device in reading order, each conductor starting at the earlier device.
 */
export function wiringOrder(project: Project): OrientedWire[] {
  const termIndex = new Map<string, number>();
  for (const c of project.components) {
    terminalsOf(c.type, c.props).forEach((d, i) => termIndex.set(`${c.id}:${d.id}`, i));
  }
  const oriented = project.wires.map((w) => {
    const flip = cmp(readingKey(project, w.to.comp), readingKey(project, w.from.comp)) < 0;
    return { wire: w, a: flip ? w.to : w.from, b: flip ? w.from : w.to };
  });
  oriented.sort(
    (p, q) =>
      cmp(readingKey(project, p.a.comp), readingKey(project, q.a.comp)) ||
      (termIndex.get(`${p.a.comp}:${p.a.terminal}`) ?? 0) - (termIndex.get(`${q.a.comp}:${q.a.terminal}`) ?? 0) ||
      cmp(readingKey(project, p.b.comp), readingKey(project, q.b.comp)),
  );
  return oriented;
}

/** Distance from a point to a polyline. */
function distToPolyline(p: Point, pts: Point[]): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    const k = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(p.x - (a.x + k * dx), p.y - (a.y + k * dy)));
  }
  return best;
}

/** Conductors within `tol` of a point, nearest first. */
export function wiresNear(routes: Map<string, Point[]>, p: Point, tol: number): Array<{ id: string; d: number }> {
  const out: Array<{ id: string; d: number }> = [];
  for (const [id, pts] of routes) {
    const d = distToPolyline(p, pts);
    if (d <= tol) out.push({ id, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out;
}
