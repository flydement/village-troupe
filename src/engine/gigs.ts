import { GIG_TYPES, PLAYS, REQUEST_LINES, VENUES, VENUE_BY_ID, levelOf, kmBetween } from './data';
import type { VenueDef } from './data';
import { dateOf, isPeak } from './calendar';
import { chance, clamp, pick, ri, weighted } from './rng';
import { acceptedGigs, gigById, gigEnd, legCost, log, money, tdays } from './state';
import type { S } from './state';
import type { Gig, GigType, Special, Tag } from './types';

/** 全局声望系数，经测算调节节奏（见 scripts/sim.ts） */
export const FAME_K = 1.3;

export function addFame(s: S, n: number, why?: string): void {
  const before = levelOf(s.fame).n;
  s.fame = Math.max(0, Math.round(s.fame + n));
  s.peakFame = Math.max(s.peakFame, s.fame);
  const after = levelOf(s.fame);
  if (after.n > before) log(s, `🎉 声望升至 ${s.fame}，春和班升为「${after.name}」！`);
  if (why && n !== 0) log(s, `声望 ${n > 0 ? '+' : ''}${Math.round(n)}（${why}）`);
}

export function maxTier(s: S): number {
  return s.fame >= 300 ? 3 : s.fame >= 100 ? 2 : 1;
}

export function wantsFor(v: VenueDef, type: GigType): Tag[] {
  const w: Tag[] = [...GIG_TYPES[type].likes.slice(0, 2)];
  if (v.taste === '武') w.push('打戏');
  if (v.taste === '文') w.push('文戏');
  return [...new Set(w)];
}

export interface OfferOpts {
  type?: GigType;
  venue?: string;
  startMin?: number;
  startMax?: number;
  special?: Special;
  budget?: number;
  days?: number;
}

export function genOffer(s: S, o: OfferOpts = {}): Gig | null {
  const tier = maxTier(s);
  const busy = (vid: string, st: number) => s.gigs.some((g) => (g.status === 'open' || g.status === 'accepted') && g.venue === vid && Math.abs(g.start - st) < 4);
  const lo = o.startMin ?? s.day + 5;
  const hi = o.startMax ?? s.day + 18;
  const start = Math.min(357, ri(s, lo, Math.max(lo, hi)));
  const month = dateOf(start).month;
  let v: VenueDef | undefined = o.venue ? VENUE_BY_ID[o.venue] : undefined;
  if (!v) {
    const pool = VENUES.filter((x) => x.tier <= tier && !busy(x.id, start) && (!o.type || x.types.includes(o.type)));
    v = weighted(s, pool, (x) => (x.tier === 1 ? 4 : x.tier === 2 ? 1.6 : 1.1)) ?? undefined;
  }
  if (!v) return null;
  let type = o.type;
  if (!type) {
    type =
      weighted(s, v.types, (t) => {
        if (t === 'temple') return v!.fest === month ? 9 : 2;
        if (t === 'ancestral') return [3, 4, 11, 12].includes(month) ? 4 : 1.7;
        if (t === 'birthday') return [5, 6, 7].includes(month) ? 3.5 : 2;
        if (t === 'shop') return 1.4;
        return 1;
      }) ?? v.types[0];
  }
  const def = GIG_TYPES[type];
  const days = o.days ?? ri(s, def.days[0], def.days[1]);
  const peak = isPeak(month) ? 1.1 : 1;
  const far = 1 + kmBetween('home', v.id) / 700;
  const fameBoost = 1 + Math.min(s.fame, 600) / 1500;
  const budget = o.budget ?? Math.round((ri(s, def.budget[0], def.budget[1]) * peak * far * fameBoost) / 100) * 100;
  const aud = Math.round(ri(s, def.aud[0], def.aud[1]) * (0.9 + Math.min(s.fame, 600) / 1000));
  const lead = tdays(s, 'home', v.id);
  const latest = start - 2 - lead;
  const life = isPeak(dateOf(s.day).month) ? ri(s, 3, 6) : ri(s, 4, 9);
  const deadline = Math.max(s.day + 2, Math.min(latest, s.day + life));
  const g: Gig = {
    id: s.nextGig++,
    venue: v.id,
    type,
    host: v.host,
    start,
    days,
    budget,
    audience: aud,
    wants: wantsFor(v, type),
    note: pick(s, REQUEST_LINES[type]),
    deadline,
    status: 'open',
    deposit: 0,
    haggled: false,
    special: o.special,
    shows: [],
  };
  s.gigs.push(g);
  return g;
}

export function refreshOffers(s: S, count: number): number {
  let made = 0;
  for (let i = 0; i < count; i++) if (genOffer(s)) made++;
  return made;
}

/** 档期与路程是否排得下（含到场前一天搭台） */
export function canFit(s: S, g: Gig): { ok: boolean; why?: string } {
  const v = VENUE_BY_ID[g.venue];
  if (s.rest) return { ok: false, why: '戏班正在歇班，先复工再接单' };
  if (s.flags.resident > s.day) return { ok: false, why: '戏班在景区驻场中，不能接乡台口' };
  if (v.tier === 2 && s.fame < 100) return { ok: false, why: '声望未到「乡班」，邻县台口接不了' };
  if (v.tier === 3 && s.fame < 300) return { ok: false, why: '声望未到「名班」，进不了州府' };
  if (g.type === 'theatre' && s.costume < 1) return { ok: false, why: '剧院要讲究以上的行头' };
  if (s.costumeDamaged > 0 && (g.type === 'ancestral' || g.type === 'theatre' || g.type === 'duel')) return { ok: false, why: '行头泡了水，高规格台口暂时接不了，先去修补' };
  if (g.start <= s.day) return { ok: false, why: '日子已经过了' };
  const others = acceptedGigs(s).filter((x) => x.id !== g.id);
  const list = [...others, g].sort((a, b) => a.start - b.start);
  const idx = list.indexOf(g);
  const prev = list[idx - 1];
  const next = list[idx + 1];
  let fromLoc: string;
  let freeDay: number;
  if (prev) {
    fromLoc = prev.venue;
    freeDay = gigEnd(prev) + 1;
  } else if (s.trip) {
    fromLoc = s.trip.to;
    freeDay = s.day + s.trip.left;
  } else {
    fromLoc = s.loc;
    freeDay = s.day;
  }
  const route = (a: string, b: string) => Math.min(tdays(s, a, b), tdays(s, a, 'home') + tdays(s, 'home', b));
  if (g.start - 1 - route(fromLoc, g.venue) < freeDay) return { ok: false, why: prev ? `接不上「${VENUE_BY_ID[prev.venue].name}」那场，路上赶不及` : '时间太紧，到不了' };
  if (next) {
    const gap = next.start - 1 - route(g.venue, next.venue);
    if (gap < gigEnd(g) + 1) return { ok: false, why: `赶不上之后「${VENUE_BY_ID[next.venue].name}」的台口` };
  }
  return { ok: true };
}

export function acceptGig(s: S, id: number): string | null {
  const g = gigById(s, id);
  if (!g || g.status !== 'open') return '这张请柬已经不在了';
  const fit = canFit(s, g);
  if (!fit.ok) return fit.why ?? '排不下';
  g.status = 'accepted';
  g.deposit = Math.round(g.budget * 0.3);
  money(s, g.deposit, `${VENUE_BY_ID[g.venue].name}${GIG_TYPES[g.type].name}订金`);
  log(s, `接下「${VENUE_BY_ID[g.venue].name}${GIG_TYPES[g.type].name}」，收订金 ¥${g.deposit}`);
  return null;
}

export function declineGig(s: S, id: number): void {
  const g = gigById(s, id);
  if (g && g.status === 'open') {
    g.status = 'declined';
    if (g.venue === 'liuhe' && g.type === 'temple') s.rel.zhou -= 1;
  }
}

export function haggleGig(s: S, id: number, pct: number): string {
  const g = gigById(s, id);
  if (!g || g.status !== 'open') return '请柬已失效';
  if (g.haggled) return '已经还过价了，东家不想再谈';
  g.haggled = true;
  const rel = g.venue === 'liuhe' ? s.rel.zhou : 0;
  const peak = isPeak(dateOf(s.day).month) ? 0.08 : 0;
  const p = clamp(0.86 - (pct / 100) * 1.35 + Math.min(s.fame, 400) / 2500 + rel * 0.015 - peak, 0.05, 0.95);
  if (chance(s, p)) {
    g.budget = Math.round((g.budget * (1 + pct / 100)) / 100) * 100;
    return `东家点头了，包场价涨到 ¥${g.budget}。`;
  }
  if (chance(s, pct > 20 ? 0.55 : 0.3)) {
    g.status = 'declined';
    log(s, `还价太高，「${VENUE_BY_ID[g.venue].name}」的东家转头找了别的班子`);
    return '东家黑了脸：“那就算了。”这单丢了。';
  }
  return '东家摇头，价钱不变。（还可以直接接单）';
}

export function discountGig(s: S, id: number): string {
  const g = gigById(s, id);
  if (!g || g.status !== 'open') return '请柬已失效';
  g.budget = Math.round((g.budget * 0.92) / 100) * 100;
  if (g.venue === 'liuhe') s.rel.zhou += 1;
  g.haggled = true;
  return `让了价，包场价 ¥${g.budget}，东家记了你一个人情。`;
}

export function cancelGig(s: S, id: number, penaltyOverride?: number): string | null {
  const g = gigById(s, id);
  if (!g || g.status !== 'accepted') return null;
  if (g.shows.length > 0) return '已经开演，不能退了';
  g.status = 'failed';
  if (g.deposit) money(s, -g.deposit, `退还订金（${VENUE_BY_ID[g.venue].name}）`);
  const penalty = penaltyOverride ?? (g.special === 'debt' ? 10 : g.special === 'charity' ? 3 : 5);
  addFame(s, -penalty, '违约不去');
  s.morale = clamp(s.morale - 4);
  return `退了订金，声望 -${penalty}。`;
}

export function expireOffers(s: S): void {
  for (const g of s.gigs) {
    if (g.status === 'open' && g.deadline < s.day) {
      g.status = 'declined';
      log(s, `「${VENUE_BY_ID[g.venue].name}${GIG_TYPES[g.type].name}」的请柬过期了，被别的班子接走`);
    }
  }
  // 清理旧数据，避免存档膨胀
  s.gigs = s.gigs.filter((g) => g.status === 'open' || g.status === 'accepted' || g.start > s.day - 40);
}

export function giveFragment(s: S, playId?: string): string | null {
  const locked = PLAYS.filter((p) => !s.plays[p.id].known);
  if (!locked.length) return null;
  const p = playId ? locked.find((x) => x.id === playId) : weighted(s, locked, (x) => (x.need <= 2 ? 3 : 1));
  if (!p) return null;
  s.plays[p.id].frags += 1;
  return p.name;
}

function prestige(tier: number): number {
  return tier === 1 ? 1 : tier === 2 ? 1.25 : 1.5;
}

export function settleGig(s: S, g: Gig): void {
  const v = VENUE_BY_ID[g.venue];
  const name = `${v.name}${GIG_TYPES[g.type].name}`;
  const played = g.shows.filter((x) => !x.missed);
  const missed = g.shows.length - played.length;
  const avg = played.length ? played.reduce((a, b) => a + b.applause, 0) / played.length : 0;
  let net = 0;
  let fame = 0;
  let win: boolean | undefined;
  const tips = g.shows.reduce((a, b) => a + b.tips, 0);
  if (g.special === 'charity') {
    fame = 15;
    log(s, `义演「${name}」圆满，乡亲们记在心里`);
    s.flags.charityDone += 1;
  } else if (g.special === 'debt') {
    fame = avg >= 60 ? 3 : -4;
    s.flags.borrowedOwed = false;
    log(s, `堂会唱完，欠老东家的情义还清了`);
  } else {
    let balance = g.budget - g.deposit;
    if (g.type === 'duel') {
      const rivalAvg = g.rival ?? 65;
      win = avg > rivalAvg;
      balance = win ? g.budget * 2 - g.deposit : Math.round(g.budget * 0.4) - g.deposit;
      if (win) {
        fame = 16;
        s.rel.zhao += 1;
        if (g.special === 'duel' || g.special === 'autumn') s.flags.autumnWon = s.flags.autumnWon || g.special === 'autumn';
        s.flags.skillToken += 1;
        log(s, `🏆 对台戏获胜！「同乐班」的赵掌柜拱手认了`);
      } else {
        fame = 2;
        s.flags.skillToken += 1;
        log(s, `对台戏输了，但偷学到同行一手绝活门道`);
      }
    } else {
      if (avg <= 40 && chance(s, 0.5)) {
        balance = Math.round(balance * 0.5);
        log(s, `东家不满意，尾款只给了一半`);
      }
      if (missed > 0) balance = Math.round((balance * (g.days - missed)) / g.days);
    }
    if (g.type === 'theatre') balance += Math.round(played.reduce((a, b) => a + b.audience * 14 * (b.applause / 100), 0));
    balance = Math.round(balance);
    if (balance >= 0) money(s, balance, `${name}尾款`);
    else money(s, balance, `${name}（对台戏落败，找补订金）`);
    net = balance + g.deposit;
    if (g.type !== 'duel') {
      fame = avg >= 85 ? 8 : avg >= 75 ? 6 : avg >= 65 ? 4 : avg >= 55 ? 2 : avg >= 45 ? 0 : avg >= 35 ? -2 : -4;
      fame *= prestige(v.tier) * (g.days >= 2 ? 1.5 : 1);
      if (fame > 0) fame *= FAME_K;
    }
    fame -= missed * 4;
  }
  addFame(s, fame, name);
  if (avg >= 60 && g.venue === 'liuhe' && g.type === 'temple') s.rel.zhou += 1;
  s.morale = clamp(s.morale + (avg >= 75 ? 5 : avg >= 55 ? 1 : avg <= 40 ? -6 : -2));
  for (const a of s.apprentices) a.progress += g.days * 2;
  if (avg >= 60 && chance(s, 0.14)) {
    const p = giveFragment(s);
    if (p) log(s, `老东家见你们唱得好，送了一卷《${p}》残本`);
  }
  const upkeep = 200 + 100 * g.days;
  money(s, -upkeep, `搭台耗材与车辆损耗（${name}）`);
  g.status = 'done';
  g.result = { applause: Math.round(avg), net: net + tips, fame: Math.round(fame), win };
  g.summary = `${name}：平均掌声 ${Math.round(avg)}，尾款 ${net - g.deposit >= 0 ? '+' : ''}${net - g.deposit}，打赏 ${tips}`;
  s.stats.gigs += 1;
  s.month.gigs += 1;
  log(s, g.summary);
}

/** 对台戏邀约：赵掌柜的同乐班 */
export function createDuel(s: S, special: Special | undefined, venue: string, startMin: number, startMax: number, budget?: number): Gig | null {
  const g = genOffer(s, { type: 'duel', venue, startMin, startMax, special, days: 3, budget });
  if (g) {
    g.rival = Math.round(58 + Math.min(s.fame, 500) / 14 + (special === 'autumn' ? 8 : 0));
    g.host = '同乐班赵掌柜';
    g.note = special === 'autumn' ? '秋季大庙会，两个班子同台三天，拿掌声说话。夺魁者全县传名。' : '赵掌柜下了战书：同乐班想跟春和班同台比一比。';
    g.deadline = Math.min(g.start - 2, s.day + 14);
    g.wants = ['绝活', '打戏', '热闹'];
  }
  return g;
}

export function legsCostText(s: S, venueId: string): { km: number; days: number; fuel: number } {
  return { km: kmBetween('home', venueId), days: tdays(s, 'home', venueId), fuel: legCost('home', venueId) * 2 };
}
