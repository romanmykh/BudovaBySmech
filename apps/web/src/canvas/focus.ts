import { useProject } from '../store/project.js';
import { terminalPos } from './geometry.js';
import { focusOn } from './viewport.js';

/** Bring a conductor into view: the point halfway between its two ends. */
export function focusWire(id: string): void {
  const p = useProject.getState().project;
  const w = p.wires.find((x) => x.id === id);
  if (!w) return;
  const ca = p.components.find((c) => c.id === w.from.comp);
  const cb = p.components.find((c) => c.id === w.to.comp);
  const a = ca && terminalPos(ca, w.from.terminal);
  const b = cb && terminalPos(cb, w.to.terminal);
  if (!a || !b) return;
  focusOn((a.x + b.x) / 2, (a.y + b.y) / 2);
}
