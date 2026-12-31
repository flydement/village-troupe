import { FUEL_PER_KM, TRUCKS, VENUE_BY_ID, kmBetween } from './data';
import { dateText } from './calendar';
import type { Actor, Gig, GameState, PendingChoice, PendingEvent } from './types';

export type S = GameState;

export function log(s: S, text: string): void {
  s.log.unshift(`${dateText(s.day)}　${text}`);
  if (s.log.length > 120) s.log.length = 120;
}

export type Cat = 'gig' | 'tips' | 'wages' | 'travel' | 'food' | 'repair' | 'buy' | 'other';

export function money(s: S, amount: number, label: string): void {
  amount = Math.round(amount);
  if (amount === 0) return;
  s.cash += amount;
  if (amount > 0) s.month.income += amount;
  else s.month.expense -= amount;
  s.ledger.unshift({ day: s.day, label, amount });
  if (s.ledger.length > 300) s.ledger.length = 300;
}

export const headcount = (s: S): number => s.actors.length + s.musicians + s.hands + s.apprentices.length;

export function tdays(s: S, from: string, to: string): number {
  if (from === to) return 0;
  const dest = to === 'home' ? VENUE_BY_ID[from] : VENUE_BY_ID[to];
  const road = dest ? dest.road : 1;
  const km = kmBetween(from, to) * road;
  return Math.floor(km / TRUCKS[s.truck.kind].dayKm);
}

export function legCost(from: string, to: string): number {
  const dest = to === 'home' ? VENUE_BY_ID[from] : VENUE_BY_ID[to];
  return Math.round(kmBetween(from, to) * FUEL_PER_KM + (dest?.toll ?? 0));
}

export const gigEnd = (g: Gig): number => g.start + g.days + (g.extraDays ?? 0) - 1;
export const acceptedGigs = (s: S): Gig[] => s.gigs.filter((g) => g.status === 'accepted').sort((a, b) => a.start - b.start);
export const gigById = (s: S, id: number): Gig | undefined => s.gigs.find((g) => g.id === id);
export const actorById = (s: S, id: string): Actor | undefined => s.actors.find((a) => a.id === id);

export function canAppear(a: Actor): boolean {
  return a.sick <= 0 && !a.strike;
}

export function pushEvent(s: S, ev: PendingEvent): void {
  if (s.pending) s.queue.push(ev);
  else s.pending = ev;
}

export function mkEvent(id: string, title: string, text: string, choices: PendingChoice[], ctx: PendingEvent['ctx'] = {}): PendingEvent {
  return { id, title, text, choices, ctx };
}

export function closeEvent(s: S): void {
  s.pending = s.queue.shift() ?? null;
}

export function attention(s: S, why: string): void {
  if (!s.attn) s.attn = why;
}
