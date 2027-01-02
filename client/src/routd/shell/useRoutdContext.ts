import type { RoutdContextResponse } from '@trek/shared';
import { create } from 'zustand';
import { routdMyApi } from '../api';

/** The last answer, kept so the navigation is right at once and offline. */
const STORAGE_KEY = 'routd_context';

interface Cached {
  userId: number;
  context: RoutdContextResponse;
}

function readCache(): Cached | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Cached) : null;
  } catch {
    return null;
  }
}

interface RoutdContextState {
  /** Whose `context` this is. */
  userId: number | null;
  context: RoutdContextResponse | null;
  loadingFor: number | null;
  /** Asks what `userId` is to the agencies; without an answer the kept one stays. */
  load: (userId: number) => Promise<void>;
}

const cached = readCache();

export const useRoutdContext = create<RoutdContextState>((set, get) => ({
  userId: cached?.userId ?? null,
  context: cached?.context ?? null,
  loadingFor: null,
  load: async (userId) => {
    if (get().loadingFor === userId) return;
    const known = get().userId === userId ? get().context : null;
    set({ userId, context: known, loadingFor: userId });
    try {
      const context = await routdMyApi.context();
      if (get().userId !== userId) return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ userId, context }));
      set({ context });
    } catch {
      // Offline or refused: keep what was known.
    } finally {
      if (get().loadingFor === userId) set({ loadingFor: null });
    }
  },
}));
