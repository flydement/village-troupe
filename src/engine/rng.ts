import type { GameState } from './types';

/** mulberry32：状态存在 s.rng 里，保证存档可复现 */
export function rnd(s: { rng: number }): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const ri = (s: { rng: number }, a: number, b: number): number => a + Math.floor(rnd(s) * (b - a + 1));
export const chance = (s: { rng: number }, p: number): boolean => rnd(s) < p;
export function pick<T>(s: { rng: number }, arr: readonly T[]): T {
  return arr[Math.floor(rnd(s) * arr.length)];
}
export function weighted<T>(s: { rng: number }, items: readonly T[], w: (t: T) => number): T | null {
  let total = 0;
  for (const it of items) total += Math.max(0, w(it));
  if (total <= 0) return null;
  let r = rnd(s) * total;
  for (const it of items) {
    r -= Math.max(0, w(it));
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}
export const clamp = (n: number, a = 0, b = 100): number => Math.max(a, Math.min(b, n));
export type S = GameState;
