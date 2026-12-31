import { PLAYS } from './data';
import { isMarketDay } from './calendar';
import { apply, marketFrag } from './actions';
import { endDay } from './day';
import { matchScore } from './data';
import { autoCast, castIsValid, closeShow } from './show';
import { acceptedGigs, gigById } from './state';
import type { S } from './state';

/** 测试与测算用的自动玩家：只做“合理的普通玩家”会做的事 */
export function botDay(s: S, opts: { buy?: boolean } = {}): void {
  if (s.day % 30 === 28 && s.cash < s.actors.reduce((a, b) => a + b.wage, 0) && !s.flags.borrowed) apply(s, { type: 'borrow' });
  // 事件
  let guard = 0;
  while (s.pending && guard++ < 8) {
    if (s.pending.result == null) {
      const i = s.pending.choices.findIndex((c, idx) => !c.disabled && (s.pending!.id === 'diva' ? idx === 2 : s.pending!.id === 'squeeze' ? idx === 0 : s.pending!.id === 'rain' ? idx === 0 : true));
      apply(s, { type: 'choose', idx: Math.max(0, i) });
      if (s.pending.result == null) apply(s, { type: 'choose', idx: s.pending.choices.findIndex((c) => !c.disabled) });
    }
    apply(s, { type: 'dismiss' });
  }
  // 演出
  if (s.showDue != null) {
    const g = gigById(s, s.showDue)!;
    let best: string | null = null;
    let bs = -1;
    for (const p of PLAYS) {
      if (!s.plays[p.id].known) continue;
      const cast = autoCast(s, p);
      if (castIsValid(s, p, cast)) continue;
      const sc = matchScore(g.type, p, g.wants) * 1.2 + s.plays[p.id].prof;
      if (sc > bs) {
        bs = sc;
        best = p.id;
      }
    }
    if (best) {
      const play = PLAYS.find((p) => p.id === best)!;
      apply(s, { type: 'showStart', gig: g.id, play: best, cast: autoCast(s, play) });
      apply(s, { type: 'showAll' });
      closeShow(s);
    }
    guard = 0;
    while (s.pending && guard++ < 8) {
      apply(s, { type: 'choose', idx: 0 });
      apply(s, { type: 'dismiss' });
    }
  }
  // 接单
  const open = s.gigs.filter((g) => g.status === 'open').sort((a, b) => b.budget - a.budget);
  for (const g of open) if (g.budget >= 2500 && acceptedGigs(s).length < 6) apply(s, { type: 'accept', id: g.id });
  // 整理残卷、收徒、集市
  for (const p of PLAYS) if (!s.plays[p.id].known && s.plays[p.id].frags >= p.need && s.slots >= 2) apply(s, { type: 'organize', play: p.id });
  if (opts.buy !== false) {
    if (s.apprentices.length === 0 && s.gradCount === 0 && s.cash > 6000) apply(s, { type: 'recruit' });
    if (isMarketDay(s.day)) {
      if (marketFrag(s) && s.cash > 4000) apply(s, { type: 'buy', item: 'frag' });
      if (s.cash > 9000 && !s.tent) apply(s, { type: 'buy', item: 'tent' });
      if (s.cash > 14000 && !s.sound) apply(s, { type: 'buy', item: 'sound' });
      if (s.cash > 22000 && s.costume === 0) apply(s, { type: 'buy', item: 'costume1' });
      if (s.cash > 30000 && s.truck.kind === 'old') apply(s, { type: 'buy', item: 'van' });
      if (s.truck.cond < 50 && s.cash > 5000) apply(s, { type: 'buy', item: 'fixTruck' });
      if (s.costumeDamaged > 0 && s.cash > 4000) apply(s, { type: 'buy', item: 'fixCostume' });
    }
  }
  endDay(s);
}

export function runBot(s: S, maxDays = 400): S {
  let n = 0;
  while (!s.ended && n++ < maxDays) botDay(s);
  return s;
}
