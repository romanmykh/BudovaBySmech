import { useEffect, useMemo, useState, type JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { roleColor } from '@budova/engine';
import { useProject } from '../store/project.js';
import { useProgress } from '../store/progress.js';
import { useUi } from '../store/ui.js';
import { wiringOrder, endLabel, deviceName, type OrientedWire } from '../canvas/wireInfo.js';
import { WireSwatch } from '../canvas/WireSwatch.js';
import { focusWire } from '../canvas/focus.js';
import { useIsTouch } from '../hooks/useMediaQuery.js';

/**
 * Every conductor of the drawing as a list to work through on site: grouped by
 * the device it starts at, in reading order, each one ticked off once it is in.
 */
export function WiringPanel(): JSX.Element {
  const { t } = useTranslation();
  const project = useProject((s) => s.project);
  const selectedWires = useProject((s) => s.selectedWires);
  const progress = useProgress();
  const isTouch = useIsTouch();
  const [hideDone, setHideDone] = useState(false);

  useEffect(() => {
    useProgress.getState().use(project.id);
  }, [project.id]);

  const order = useMemo(() => wiringOrder(project), [project]);
  const groups = useMemo(() => {
    const out: Array<{ comp: string; items: OrientedWire[] }> = [];
    for (const o of order) {
      const last = out[out.length - 1];
      if (last && last.comp === o.a.comp) last.items.push(o);
      else out.push({ comp: o.a.comp, items: [o] });
    }
    return out;
  }, [order]);
  const doneCount = project.wires.filter((w) => progress.done.has(w.id)).length;

  const open = (id: string) => {
    useProject.getState().select([], [id], []);
    focusWire(id);
    // On a phone the list covers the drawing: get out of the way.
    if (window.matchMedia('(max-width: 900px)').matches) useUi.getState().set('drawer', null);
  };

  return (
    <div className="flex h-full flex-col text-xs">
      <div className="border-b px-2.5 py-2" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2">
          <span className="sect-title">{t('wiring.title')}</span>
          <span className="ml-auto mono">{t('wiring.progress', { done: doneCount, total: project.wires.length })}</span>
        </div>
        <div
          className="mt-1.5 h-1.5 overflow-hidden rounded"
          style={{ background: 'var(--bg-sunken)' }}
          aria-hidden
        >
          <div
            className="h-full"
            style={{
              width: `${project.wires.length ? (doneCount / project.wires.length) * 100 : 0}%`,
              background: 'var(--ok)',
            }}
          />
        </div>
        <div className="dim mt-1.5 leading-snug">{t('wiring.hint')}</div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />
            <span>{t('wiring.hideDone')}</span>
          </label>
          <button
            className={`${isTouch ? 'btn btn-touch' : 'btn btn-sm'} ml-auto`}
            disabled={!doneCount}
            onClick={() => progress.reset()}
          >
            {t('wiring.reset')}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!order.length && <div className="dim p-3 text-center">{t('wiring.empty')}</div>}
        {groups.map((g) => {
          const items = hideDone ? g.items.filter((o) => !progress.done.has(o.wire.id)) : g.items;
          if (!items.length) return null;
          return (
            <div key={g.comp}>
              <div
                className="sticky top-0 z-[1] border-b px-2.5 py-1 font-semibold"
                style={{ background: 'var(--bg-sunken)', borderColor: 'var(--border)' }}
              >
                {deviceName(project, g.comp, t)}
              </div>
              {items.map((o) => {
                const w = o.wire;
                const done = progress.done.has(w.id);
                const sel = selectedWires.includes(w.id);
                return (
                  <div
                    key={w.id}
                    className="flex items-center gap-2 border-b px-2.5"
                    style={{
                      borderColor: 'var(--border)',
                      background: sel ? 'var(--bg-active)' : undefined,
                      opacity: done && !sel ? 0.55 : 1,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => progress.toggle(w.id)}
                      aria-label={t('wiring.markDone')}
                      className={isTouch ? '!h-6 !w-6' : ''}
                    />
                    <button
                      className={`flex min-w-0 flex-1 items-center gap-2 text-left ${isTouch ? 'py-3' : 'py-1.5'}`}
                      onClick={() => open(w.id)}
                    >
                      <WireSwatch color={roleColor(w)} pe={w.role === 'PE' || w.role === 'PEN'} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">
                          <b>{endLabel(project, o.a, t)}</b> → {endLabel(project, o.b, t)}
                        </span>
                        <span className="faint mono text-[10px]">
                          {w.role} · {w.csa} mm² · {w.length} m
                        </span>
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
