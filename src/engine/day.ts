import { START_ACTORS, START_CASH, PLAYS, levelOf, TOTAL_DAYS, TRUCKS, VENUE_BY_ID, FOOD_PER_HEAD, matchScore, makeActor } from './data';
import { dateOf, dateText, isMarketDay, isMonthStart, isWet, rollWeather } from './calendar';
import { checkEnding } from './ending';
import { makeSoak, makeSqueeze, rollRandomEvent } from './events';
import { createDuel, expireOffers, genOffer, refreshOffers, settleGig } from './gigs';
import { chance, clamp, ri } from './rng';
import { acceptedGigs, attention, gigEnd, headcount, legCost, log, mkEvent, money, pushEvent, tdays } from './state';
import type { S } from './state';
import type { GameState, Gig, GigType } from './types';
import { makeRain } from './events';

export function createGame(seed = Date.now() % 2147483647): GameState {
  const s = {
    v: 1,
    rng: seed,
    day: 0,
    cash: START_CASH,
    fame: 0,
    peakFame: 0,
    morale: 70,
    truck: { kind: 'old', cond: 60 },
    costume: 0,
    costumeDamaged: 0,
    tent: false,
    sound: false,
    musicians: 2,
    hands: 1,
    actors: START_ACTORS(),
    apprentices: [],
    gradCount: 0,
    plays: Object.fromEntries(PLAYS.map((p) => [p.id, { known: p.start, prof: p.start ? 35 : 0, frags: 0 }])),
    gigs: [],
    nextGig: 1,
    loc: 'home',
    trip: null,
    slots: 2,
    weather: [],
    rest: false,
    restMonths: 0,
    unpaid: 0,
    showDue: null,
    showing: null,
    pending: null,
    queue: [],
    dayMods: { aud: 1, appl: 0 },
    attn: null,
    log: [],
    ledger: [],
    month: { name: '三月', income: 0, expense: 0, gigs: 0, fame: 0, cash: START_CASH },
    books: [],
    rel: { zhou: 0, zhao: 0 },
    flags: { soloShows: 0, borrowed: false, borrowedOwed: false, debtGigMade: false, autumnMade: false, autumnWon: false, charityDone: 0, tutorial: 0, copyOk: false, skillToken: 0, resident: 0, residentPaid: false, seenTips: [], cool: {} },
    stats: { shows: 0, audience: 0, tips: 0, applauseSum: 0, gigs: 0, starLead: 0, starShows: 0, flops: 0, hits: 0 },
    opts: { autoRehearse: true, sound: true },
    ended: null,
  } satisfies GameState as GameState;
  for (let d = 0; d < TOTAL_DAYS + 4; d++) s.weather.push(rollWeather(s, d));
  // 开局保底台口：教学线索，第 4 天就有第一场
  const mk = (venue: string, type: GigType, start: number, days: number, budget: number, aud: number, deadline: number): void => {
    const g = genOffer(s, { venue, type, startMin: start, startMax: start, days, budget });
    if (g) {
      g.audience = aud;
      g.deadline = deadline;
    }
  };
  mk('taoxi', 'birthday', 3, 1, 2400, 110, 2);
  mk('liuhe', 'temple', 8, 3, 6000, 500, 4);
  mk('baita', 'birthday', 13, 1, 2800, 140, 9);
  mk('yunling', 'ancestral', 17, 2, 5000, 260, 12);
  log(s, '三月初一，春和班在县城后院开了箱。老周托人捎来请柬——春庙会季，要开张了。');
  return s;
}

/* ───────── 出行 ───────── */
function beginTrip(s: S, to: string): boolean {
  const from = s.loc;
  if (from === to) return false;
  const k = tdays(s, from, to);
  const cost = legCost(from, to);
  money(s, -cost, `路费（${from === 'home' ? '县城' : VENUE_BY_ID[from].name} → ${to === 'home' ? '县城' : VENUE_BY_ID[to].name}）`);
  let left = k;
  const w = s.weather[s.day];
  const t = s.truck;
  const base = t.cond < 40 ? 0.35 : t.cond < 60 ? 0.1 : 0.03;
  const p = base * TRUCKS[t.kind].breakMul * (isWet(w) ? 1.8 : 1);
  if (chance(s, p)) {
    const fix = Math.round((ri(s, 800, 3000) * (t.kind === 'old' ? 1 : 0.8)) / 50) * 50;
    money(s, -fix, '半路抛锚，修车');
    t.cond = clamp(t.cond + 15);
    left += 1;
    log(s, `🚛 车在半道抛了锚，修车 ¥${fix}，耽误一天`);
  }
  t.cond = clamp(t.cond - (t.kind === 'old' ? 2 : 1));
  if (isWet(w) && chance(s, 0.12) && to !== 'home') pushEvent(s, makeSoak(s));
  if (left <= 0) {
    s.loc = to;
    s.trip = null;
    log(s, `到了${to === 'home' ? '县城' : VENUE_BY_ID[to].name}`);
    return true;
  }
  s.loc = 'road';
  s.trip = { from, to, left };
  log(s, `出发去${to === 'home' ? '县城' : VENUE_BY_ID[to].name}，路上要 ${left} 天`);
  return false;
}

function planMove(s: S): boolean {
  const nxt = acceptedGigs(s).find((g) => gigEnd(g) >= s.day);
  if (!nxt) {
    if (s.loc !== 'home' && s.loc !== 'road') return beginTrip(s, 'home');
    return false;
  }
  if (s.loc === nxt.venue) return false;
  if (s.loc === 'home') {
    const dep = nxt.start - 1 - tdays(s, 'home', nxt.venue);
    if (s.day >= dep) return beginTrip(s, nxt.venue);
    return false;
  }
  // 在外面：直接去还是先回家？
  const direct = tdays(s, s.loc, nxt.venue);
  const depDirect = nxt.start - 1 - direct;
  const home = tdays(s, s.loc, 'home');
  const homeThen = tdays(s, 'home', nxt.venue);
  const slackViaHome = nxt.start - 1 - homeThen - (s.day + home);
  if (slackViaHome >= 2 && s.day < depDirect) return beginTrip(s, 'home');
  if (s.day >= depDirect) return beginTrip(s, nxt.venue);
  return false;
}

/* ───────── 月结 ───────── */
function monthly(s: S): void {
  const d = dateOf(s.day - 1);
  const wages = s.actors.reduce((t, a) => t + a.wage, 0);
  const due = Math.round(s.rest ? wages / 2 : wages);
  if (s.cash >= due) {
    money(s, -due, s.rest ? '月包银（歇班减半）' : '月包银');
    s.unpaid = 0;
    log(s, `📅 发了上月包银 ¥${due}`);
  } else {
    s.unpaid += 1;
    s.morale = clamp(s.morale - 22);
    for (const a of s.actors) {
      a.mood = clamp(a.mood - 15);
      a.loyalty = clamp(a.loyalty - 8);
    }
    log(s, `⚠️ 钱不够，包银 ¥${due} 发不出去！人心浮动`);
    attention(s, '包银发不出，人心浮动');
  }
  s.month.fame = s.fame;
  s.month.cash = s.cash;
  s.month.name = dateOf(s.day - 1).name;
  s.books.push(s.month);
  s.month = { name: dateOf(s.day).name, income: 0, expense: 0, gigs: 0, fame: s.fame, cash: s.cash };
  s.restMonths = s.rest ? s.restMonths + 1 : 0;
  s.truck.cond = clamp(s.truck.cond - 1);
  void d;
  const n = refreshOffers(s, ri(s, 2, 3) + levelOf(s.fame).n);
  log(s, `台口情报板上新了 ${n} 张请柬`);
  // 情义钱要还一场堂会
  const m = dateOf(s.day).month;
  if (s.flags.borrowedOwed && !s.flags.debtGigMade && (m === 1 || m === 8)) {
    const g = genOffer(s, { type: 'birthday', venue: 'liuhe', days: 1, budget: 0, special: 'debt', startMin: s.day + 8, startMax: s.day + 12 });
    if (g) {
      g.host = '老东家';
      g.note = '去年借你的情义钱，今年旺季请你免费唱一场堂会。';
      g.deadline = g.start - 2;
      s.flags.debtGigMade = true;
      pushEvent(s, mkEvent('notice', '老东家的堂会', '老东家托人捎话：“那笔情义钱，旺季来唱一场堂会就算还了。”请柬已在台口板上，不接就是失信。', [{ label: '记下了' }]));
    }
  }
  attention(s, '月初：发包银、新请柬');
}

function growApprentices(s: S): void {
  for (const ap of [...s.apprentices]) {
    ap.progress += 1;
    if (ap.progress >= 120) {
      const mentor = s.actors.find((a) => a.id === ap.mentor);
      const a = makeActor({ id: `grad${s.gradCount}`, name: ap.name, role: '武生', sing: 55, body: 68, stage: 60, fans: 25, temper: '温和', loyalty: 80, wage: 1500, bio: '学徒出师，在班里长大的新武生。', grad: true });
      if (mentor && mentor.skills.length) a.skills = mentor.skills.filter((k) => k === 'gaotai').slice(0, 1);
      s.actors.push(a);
      s.apprentices = s.apprentices.filter((x) => x.id !== ap.id);
      s.gradCount += 1;
      s.morale = clamp(s.morale + 5);
      log(s, `🎓 ${ap.name}出师了，留在班里当武生新星`);
      pushEvent(s, mkEvent('notice', '学徒出师', `${ap.name}三个月的苦功没白下，出师那天，全班给他摆了一桌。他留在班里当武生，月包银 ¥1,500。`, [{ label: '好' }]));
    }
  }
}

/* ───────── 新的一天 ───────── */
function startDay(s: S): void {
  const wetToday = isWet(s.weather[s.day]);
  s.slots = 2;
  s.dayMods = { aud: 1, appl: 0 };
  const away = s.loc !== 'home';
  for (const a of s.actors) {
    a.fatigue = clamp(a.fatigue - (away ? 8 : 18));
    a.mood = clamp(a.mood + (a.mood < 60 ? 1 : -1));
    if (a.sick > 0) a.sick -= 1;
    else if (chance(s, (away || wetToday) ? 0.022 : 0.011)) {
      a.sick = ri(s, 2, 4);
      log(s, `🤒 ${a.name}染了风寒，歇 ${a.sick} 天`);
    }
  }
  if (s.costumeDamaged > 0) s.costumeDamaged -= 1;
  for (const p of Object.values(s.plays)) if (p.known && p.prof > 25) p.prof -= 1;
  expireOffers(s);
  growApprentices(s);

  // 行程
  let arrived = false;
  if (s.trip) {
    s.trip.left -= 1;
    if (s.trip.left <= 0) {
      s.loc = s.trip.to;
      log(s, `到了${s.trip.to === 'home' ? '县城' : VENUE_BY_ID[s.trip.to].name}`);
      s.trip = null;
      arrived = true;
    }
  } else {
    arrived = planMove(s);
  }
  if (s.trip) s.slots = 1;
  if (s.loc !== 'home') {
    const food = headcount(s) * FOOD_PER_HEAD;
    money(s, -food, '吃住');
  }

  // 景区驻场结束
  if (s.flags.resident > 0 && s.day >= s.flags.resident && !s.flags.residentPaid) {
    s.flags.residentPaid = true;
    money(s, 16000, '景区驻场酬金');
    s.fame += 0;
    log(s, '景区驻场期满，领了 ¥16,000');
    attention(s, '驻场期满');
  }

  // 今天有没有台口
  const g = acceptedGigs(s).find((x) => s.day >= x.start && s.day <= gigEnd(x));
  if (g) {
    const atVenue = s.loc === g.venue && !s.trip;
    const shown = g.shows.some((x) => x.day === s.day);
    if (atVenue && !shown) {
      s.showDue = g.id;
      if (arrived && s.day === g.start) {
        s.dayMods.appl -= 10;
        log(s, '⚠️ 刚到就开锣，台没搭好，发挥受影响');
      }
      if (wetToday && !s.tent) pushEvent(s, makeRain(s, g.id));
      else if (wetToday) log(s, '下雨了，好在有雨棚');
      attention(s, `今天在${VENUE_BY_ID[g.venue].name}开演`);
    } else if (!atVenue && !shown) {
      g.shows.push({ day: s.day, playId: null, cast: {}, applause: 0, audience: 0, tips: 0, mistakes: 0, missed: true });
      log(s, `❌ 没赶到${VENUE_BY_ID[g.venue].name}，误了开锣`);
      attention(s, '误场了');
      if (g.shows.length >= g.days + (g.extraDays ?? 0)) settleGig(s, g);
    }
  } else if (arrived) {
    attention(s, '到地方了');
  }

  // 周期性
  if (s.day % 7 === 0 && s.day > 0) {
    const n = refreshOffers(s, (chance(s, 0.7) ? 1 : 0) + (s.fame >= 300 ? 1 : 0));
    if (n) attention(s, '台口情报板刷新');
  }
  if (isMonthStart(s.day) && s.day > 0) monthly(s);
  if (isMarketDay(s.day)) {
    log(s, '🛒 今天是十五，县里赶集，行头乐器药材摊开张');
    attention(s, '县里集市开张');
  }

  // 剧本事件
  if (s.day === 5) {
    const gg = acceptedGigs(s).find((x) => x.venue === 'liuhe' && !x.special);
    if (gg) {
      s.flags.cool[`sq${gg.id}`] = 1;
      const ev = makeSqueeze(s, gg.id);
      if (ev) pushEvent(s, ev);
    }
  }
  if (s.day === 6 && !s.flags.copyOk) {
    s.flags.copyOk = true;
    s.plays.qingfeng.frags += 1;
    pushEvent(s, mkEvent('notice', '残卷整理预览', '老周顺手塞来一卷发黄的《清风亭》残本：“你们班里陈老生懂行，整理整理，兴许能排出来。”集齐 2 卷残本，可在「剧目」页整理成戏（耗 2 个时段、¥200）。', [{ label: '收下' }]));
  }
  if (s.day === 180 && !s.flags.autumnMade) {
    s.flags.autumnMade = true;
    const dg = createDuel(s, 'autumn', 'qingshi', s.day + 12, s.day + 16, 5500);
    if (dg) {
      dg.deadline = dg.start - 2;
      pushEvent(s, mkEvent('notice', '秋季大庙会·对台戏', '青石埠的秋季大庙会又到了，这回同乐班的赵掌柜亲自下了战书：三天对台戏，夺魁者传名全县，赢家拿双份。请柬已在台口板上，需声望达到「乡班」才能应战。', [{ label: '记下了' }]));
    }
  }
  if (s.day >= 7 && s.day !== 5 && s.day !== 6) rollRandomEvent(s);

  checkEnding(s);
}

export function endDay(s: S): string | null {
  if (s.ended) return '这一年已经唱完了';
  if (s.pending) return '还有事没处理';
  if (s.showDue != null) return '今天还有一场戏没唱';
  if (s.showing) return '演出还没收场';
  if (s.opts.autoRehearse) autoRehearse(s);
  s.attn = null;
  s.day += 1;
  if (s.day >= TOTAL_DAYS) {
    checkEnding(s);
    return null;
  }
  startDay(s);
  return null;
}

export function fastForward(s: S, maxDays = 30): number {
  let n = 0;
  while (n < maxDays && !s.ended) {
    const err = endDay(s);
    if (err) break;
    n += 1;
    if (s.attn || s.pending || s.showDue != null) break;
  }
  return n;
}

export function autoRehearse(s: S): void {
  const nxt = acceptedGigs(s).find((g) => gigEnd(g) >= s.day);
  while (s.slots > 0) {
    const known = PLAYS.filter((p) => s.plays[p.id].known && s.plays[p.id].prof < 95);
    if (!known.length) return;
    let best = known[0];
    let bs = -1;
    for (const p of known) {
      const fit = nxt ? matchScore(nxt.type, p, nxt.wants) : 60;
      const sc = (fit + 20) * (100 - s.plays[p.id].prof);
      if (sc > bs) {
        bs = sc;
        best = p;
      }
    }
    rehearse(s, best.id);
  }
}

export function rehearse(s: S, playId: string): string | null {
  const p = s.plays[playId];
  if (!p?.known) return '这出戏还没会';
  if (s.slots <= 0) return '今天的时段用完了';
  if (p.prof >= 100) return '已经滚瓜烂熟';
  const gain = p.prof < 60 ? 14 : p.prof < 80 ? 9 : 5;
  p.prof = clamp(p.prof + (s.trip ? Math.ceil(gain / 2) : gain));
  s.slots -= 1;
  for (const a of s.actors) if (a.sick <= 0) a.fatigue = clamp(a.fatigue + 2);
  return null;
}

export const dateLabel = dateText;
export type { Gig };
