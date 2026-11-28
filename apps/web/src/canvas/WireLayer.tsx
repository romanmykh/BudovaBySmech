import { memo, type JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { roleColor, type Point, type Project, type Wire } from '@budova/engine';
import { roundedPathOf, polylineMid } from './geometry.js';
import { endLabel } from './wireInfo.js';

export interface WireLayerProps {
  project: Project;
  /** Route of every conductor, worked out once by the canvas. */
  routes: Map<string, Point[]>;
  /**
   * Conductors to bring forward. When set, every other conductor is faded so
   * that the ones that matter can be followed through a busy drawing.
   */
  focus: Set<string> | null;
  /**
   * Touch input: a finger that lands on a conductor may be starting to pan, so
   * the canvas decides on lift-off what was tapped, and nothing here reacts to
   * double taps.
   */
  touch: boolean;
  /** Scale of the view, to keep the end labels a readable size. */
  zoom: number;
  wireI: Record<string, number>;
  selected: string[];
  highlighted: string[];
  live: boolean;
  showLabels: boolean;
  /** A device is being dragged: draw plain routes until it is dropped. */
  dragging?: boolean;
  /** Current read-outs are only legible above a certain zoom. */
  showCurrents: boolean;
  onSelect(e: React.PointerEvent, id: string): void;
  onAddBend(id: string, x: number, y: number): void;
  onBendDown(e: React.PointerEvent, id: string, index: number): void;
  onBendRemove(id: string, index: number): void;
  /** Canvas coordinates of a pointer event, for placing a new bend point. */
  toWorld(e: React.MouseEvent): { x: number; y: number };
}

/** Stroke width from the conductor cross-section, so 1,5 and 10 mm² look different. */
function widthFor(csa: number): number {
  return Math.min(6, 1.4 + Math.log2(Math.max(0.75, csa)) * 0.7);
}

/** Relative luminance of a #rrggbb colour, 0 (black) … 1 (white). */
function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0.5;
  const n = parseInt(m[1]!, 16);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

function WireLayerImpl(p: WireLayerProps): JSX.Element {
  const { t } = useTranslation();
  const routes = p.routes;
  const sel = new Set(p.selected);
  const hi = new Set(p.highlighted);

  // Faded conductors first, so the ones in focus are drawn over them.
  const ordered = p.focus
    ? [...p.project.wires.filter((w) => !p.focus!.has(w.id)), ...p.project.wires.filter((w) => p.focus!.has(w.id))]
    : p.project.wires;

  return (
    <g>
      {ordered.map((w: Wire) => {
        const pts = routes.get(w.id);
        if (!pts) return null;
        const d = roundedPathOf(pts);
        const color = roleColor(w);
        const current = p.wireI[w.id] ?? 0;
        const flowing = p.live && current > 0.02;
        // Animation speed follows the magnitude of the current.
        const dur = flowing ? Math.max(0.12, 1.6 / Math.min(40, Math.max(0.3, current))) : 0;
        const isSel = sel.has(w.id);
        const isHi = hi.has(w.id);
        const faded = !!p.focus && !p.focus.has(w.id);
        const mid = polylineMid(pts);
        const width = widthFor(w.csa);
        // A black (or very dark) conductor is drawn with a light edge so that it
        // stays visible on the dark canvas and stays black.
        const dark = luminance(color) < 0.05;

        return (
          <g
            key={w.id}
            data-wire={w.id}
            opacity={faded ? 0.16 : 1}
            onPointerDown={(e) => p.onSelect(e, w.id)}
            onDoubleClick={
              p.touch
                ? undefined
                : (e) => {
                    // A double-click anywhere along the run drops a bend point there.
                    e.stopPropagation();
                    const pt = p.toWorld(e);
                    p.onAddBend(w.id, pt.x, pt.y);
                  }
            }
          >
            {/* hit area: wide enough to grab, narrower than the gap to a neighbour */}
            <path d={d} stroke="transparent" strokeWidth={p.touch ? 9 : 8} fill="none" className="cursor-pointer" />
            {dark && (
              <path
                d={d}
                stroke="var(--wire-edge-dark)"
                strokeWidth={width + 2.2}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
                pointerEvents="none"
              />
            )}
            {(isSel || isHi) && (
              <path
                d={d}
                stroke={isHi ? 'var(--warn)' : 'var(--accent)'}
                strokeWidth={width + 7}
                strokeOpacity={0.35}
                fill="none"
                strokeLinejoin="round"
              />
            )}
            <path
              d={d}
              stroke={color}
              strokeWidth={width}
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {/* the green-yellow of a protective conductor, drawn as a stripe */}
            {(w.role === 'PE' || w.role === 'PEN') && !w.color && (
              <path
                d={d}
                stroke="#e8d23a"
                strokeWidth={widthFor(w.csa)}
                strokeDasharray="4 6"
                fill="none"
                strokeLinejoin="round"
              />
            )}
            {flowing && (
              <path
                d={d}
                stroke="#ffffff"
                strokeOpacity={0.85}
                strokeWidth={Math.max(1, widthFor(w.csa) - 1.2)}
                fill="none"
                className="flowing"
                style={{ ['--flow-dur' as any]: `${dur}s` }}
                strokeLinecap="round"
              />
            )}
            {p.showLabels && (
              <text
                x={mid.x}
                y={mid.y - 4}
                fontSize={9}
                textAnchor="middle"
                fill="var(--text-faint)"
                pointerEvents="none"
              >
                {`${w.csa} mm² · ${w.length} m`}
              </text>
            )}
            {p.showCurrents && current > 0.02 && (
              <text
                x={mid.x}
                y={mid.y + 12}
                fontSize={10}
                textAnchor="middle"
                fill={color}
                fontWeight={600}
                pointerEvents="none"
              >
                {current >= 1 ? `${current.toFixed(1)} A` : `${(current * 1000).toFixed(0)} mA`}
              </text>
            )}
            {/* on touch, bend handles only on the selected conductor: elsewhere they steal taps */}
            {(p.touch && !isSel ? [] : w.points ?? []).map((pt, i) => (
              <circle
                key={i}
                cx={pt.x}
                cy={pt.y}
                r={isSel ? 4.5 : 3}
                fill={isSel ? 'var(--accent)' : color}
                stroke="var(--bg-panel)"
                strokeWidth={0.8}
                className="cursor-move"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  p.onBendDown(e, w.id, i);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  p.onBendRemove(w.id, i);
                }}
              />
            ))}
          </g>
        );
      })}
    </g>
  );
}

export const WireLayer = memo(WireLayerImpl);

/**
 * Tags at both ends of one or a few selected conductors, naming the device and
 * terminal each end lands on. Drawn above the devices so nothing covers them.
 */
export function WireEndTags(p: { project: Project; routes: Map<string, Point[]>; selected: string[]; zoom: number }): JSX.Element {
  const { t } = useTranslation();
  const routes = p.routes;
  const labelled = p.selected.length > 0 && p.selected.length <= 3 ? p.selected : [];
  const s = 1 / Math.max(0.5, Math.min(2.5, p.zoom));
  return (
    <g>
      {labelled.map((id) => {
        const w = p.project.wires.find((x) => x.id === id);
        const pts = routes.get(id);
        if (!w || !pts || pts.length < 2) return null;
        return [
          { end: w.from, at: pts[0]!, next: pts[1]! },
          { end: w.to, at: pts[pts.length - 1]!, next: pts[pts.length - 2]! },
        ].map(({ end, at, next }, k) => {
          const text = endLabel(p.project, end, t);
          const fs = 11 * s;
          const wBox = (text.length * 0.6 + 1.2) * fs;
          const hBox = fs * 1.6;
          // Put the tag beside the lead, away from the device the conductor enters.
          const dx = next.x - at.x;
          const dy = next.y - at.y;
          const vertical = Math.abs(dy) >= Math.abs(dx);
          const cx = vertical ? at.x + wBox / 2 + 6 * s : at.x + Math.sign(dx || 1) * (wBox / 2 + 8 * s);
          // Clear of the device's own label, which sits just above its body.
          const cy = vertical ? at.y + Math.sign(dy || 1) * (hBox / 2 + 18 * s) : at.y - hBox / 2 - 4 * s;
          return (
            <g key={`${id}-${k}`} pointerEvents="none">
              <circle cx={at.x} cy={at.y} r={7 * s} fill="none" stroke="var(--accent)" strokeWidth={2.2 * s} />
              <rect
                x={cx - wBox / 2}
                y={cy - hBox / 2}
                width={wBox}
                height={hBox}
                rx={3 * s}
                fill="var(--accent)"
              />
              <text
                x={cx}
                y={cy + fs * 0.36}
                fontSize={fs}
                fontWeight={600}
                textAnchor="middle"
                fill="var(--accent-text)"
              >
                {text}
              </text>
            </g>
          );
        });
      })}
    </g>
  );
}
