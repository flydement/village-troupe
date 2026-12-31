import type { GameState } from './types';

const KEY = 'village-troupe-save-v1';

export function saveGame(s: GameState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* 存档满了或被禁用时不影响游玩 */
  }
}

export function hasSave(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

/** 读档并校验形状；坏档返回 null */
export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    if (s.v !== 1 || !Array.isArray(s.actors) || !Array.isArray(s.gigs) || !Array.isArray(s.weather) || typeof s.day !== 'number' || !s.plays) return null;
    s.flags = { ...{ cool: {}, seenTips: [] }, ...s.flags };
    return s;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
