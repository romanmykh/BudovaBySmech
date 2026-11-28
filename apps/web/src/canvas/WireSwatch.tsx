import { type JSX } from 'react';

/** A short length of conductor in its own colour, for lists. */
export function WireSwatch({ color, pe }: { color: string; pe?: boolean }): JSX.Element {
  return (
    <svg width={22} height={10} viewBox="0 0 22 10" className="shrink-0" aria-hidden>
      <line x1={1} y1={5} x2={21} y2={5} stroke="var(--wire-edge-dark)" strokeWidth={6} strokeLinecap="round" />
      <line x1={1} y1={5} x2={21} y2={5} stroke={color} strokeWidth={4} strokeLinecap="round" />
      {pe && <line x1={1} y1={5} x2={21} y2={5} stroke="#e8d23a" strokeWidth={4} strokeDasharray="3 4" />}
    </svg>
  );
}
