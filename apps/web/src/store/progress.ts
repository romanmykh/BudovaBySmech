import { create } from 'zustand';

/**
 * Which conductors have already been installed on site, per project. Kept in
 * the browser beside the project rather than in it: ticking a conductor off is
 * not an edit of the design and must not land in its undo history.
 */
const KEY = 'budova.wired.';

function load(projectId: string): string[] {
  try {
    const raw = localStorage.getItem(KEY + projectId);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function save(projectId: string, ids: string[]): void {
  try {
    localStorage.setItem(KEY + projectId, JSON.stringify(ids));
  } catch {
    /* private mode or storage full: the ticks last for this visit only */
  }
}

interface ProgressState {
  projectId: string | null;
  done: Set<string>;
  use(projectId: string): void;
  toggle(wireId: string): void;
  reset(): void;
}

export const useProgress = create<ProgressState>((set, get) => ({
  projectId: null,
  done: new Set(),
  use: (projectId) => {
    if (get().projectId === projectId) return;
    set({ projectId, done: new Set(load(projectId)) });
  },
  toggle: (wireId) => {
    const { projectId, done } = get();
    const next = new Set(done);
    if (next.has(wireId)) next.delete(wireId);
    else next.add(wireId);
    if (projectId) save(projectId, [...next]);
    set({ done: next });
  },
  reset: () => {
    const { projectId } = get();
    if (projectId) save(projectId, []);
    set({ done: new Set() });
  },
}));
