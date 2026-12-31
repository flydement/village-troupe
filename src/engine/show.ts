import { GIG_TYPES, PLAY_BY_ID, SKILL_BY_ID, VENUE_BY_ID, matchScore } from './data';
import type { PlayDef } from './data';
import { makeCrowd, makeEncore } from './events';
import { settleGig } from './gigs';
import { chance, clamp, rnd } from './rng';
import { actorById, canAppear, gigById, gigEnd, log, money, pushEvent } from './state';
import type { S } from './state';
import type { Actor, ActResult, Gig, Role } from './types';

export const ACT_NAMES = ['开场', '正戏', '收尾'] as const;
export const TIP_SHARE = 0.6; // 角儿 25% + 乐师 10% + 杂工 5% 分走 40%

const roleFit = (a: Actor, r: Role): number => (a.role === r ? 1 : a.alt === r ? 0.85 : 0.6);
const stateMul = (a: Actor): number => 1 - (a.fatigue > 70 ? 0.08 : 0) - (a.mood < 30 ? 0.08 : 0) - (a.sick > 0 ? 0.1 : 0);

export function autoCast(s: S, play: PlayDef): Record<string, string> {
  const cast: Record<string, string> = {};
  const used = new Set<string>();
  const order = [...play.roles].sort((a, b) => (a === '花旦' ? -1 : b === '花旦' ? 1 : 0));
  for (const r of order) {
    let best: Actor | null = null;
    let bestScore = -1;
    for (const a of s.actors) {
      if (used.has(a.id) || !canAppear(a)) continue;
      let sc = roleFit(a, r) * ((a.sing * play.sing + a.body * (1 - play.sing)) * 0.5 + a.stage * 0.5) * stateMul(a);
      if (s.flags.soloShows > 0 && a.id === 'yulan' && r === '花旦') sc += 500;
      if (a.role !== r && a.alt !== r) sc *= 0.7;
      if (sc > bestScore) {
        best = a;
        bestScore = sc;
      }
    }
    if (best) {
      cast[r] = best.id;
      used.add(best.id);
    }
  }
  return cast;
}

export function castIsValid(s: S, play: PlayDef, cast: Record<string, string>): string | null {
  const ids = new Set<string>();
  for (const r of play.roles) {
    const a = cast[r] ? actorById(s, cast[r]) : undefined;
    if (!a) return `「${r}」还没人定`;
    if (!canAppear(a)) return `${a.name}${a.sick > 0 ? '病了' : '在闹情绪'}，换个人`;
    if (ids.has(a.id)) return `${a.name}分身乏术`;
    ids.add(a.id);
  }
  if (play.id === 'baiyao') {
    const skills = s.actors.reduce((n, a) => n + a.skills.length, 0);
    if (skills < 3) return '《百鸟朝凤》要班里有 3 项绝活才能排';
  }
  return null;
}

export interface ShowEval {
  call: number;
  perf: number;
  match: number;
  bonus: number;
  skillBonus: number;
  mistakeP: number;
  expected: number;
}

export function evalShow(s: S, gig: Gig, play: PlayDef, cast: Record<string, string>): ShowEval {
  const members = play.roles.map((r) => ({ r, a: actorById(s, cast[r]) })).filter((x): x is { r: Role; a: Actor } => !!x.a);
  const n = Math.max(1, members.length);
  const call = members.reduce((t, { r, a }) => t + (a.stage * 0.6 + a.fans * 0.4) * roleFit(a, r), 0) / n;
  const skill = members.reduce((t, { r, a }) => t + (a.sing * play.sing + a.body * (1 - play.sing)) * roleFit(a, r), 0) / n;
  const sm = members.reduce((t, { a }) => t + stateMul(a), 0) / n;
  const prof = s.plays[play.id].prof;
  const perf = (skill * 0.5 + prof * 0.5) * sm;
  const match = matchScore(gig.type, play, gig.wants);
  const skillBonus = Math.min(
    9,
    members.reduce((t, { a }) => t + a.skills.filter((k) => SKILL_BY_ID[k]?.role === a.role).length * 3, 0),
  );
  const bonus = s.costume * 2 + (s.sound ? 2 : 0) + (s.musicians - 2) * 2 + (s.hands >= 2 ? 1 : 0);
  let mp = (100 - prof) * 0.0025 + [0, 0, 0.015, 0.04, 0.08][play.diff];
  for (const { a } of members) mp += (a.sick > 0 ? 0.05 : 0) + (a.fatigue > 70 ? 0.02 : 0) + (a.mood < 30 ? 0.02 : 0);
  const core = 0.35 * call + 0.65 * perf;
  const expected = core * (0.55 + (0.45 * match) / 100) * 0.92 + skillBonus + bonus - 4;
  return { call, perf, match, bonus, skillBonus, mistakeP: clamp(mp, 0, 0.6), expected };
}

function weatherAud(s: S): number {
  const w = s.weather[s.day];
  const tent = s.tent;
  if (w === 'sunny') return 1;
  if (w === 'cloudy') return 0.95;
  if (w === 'rain') return tent ? 0.9 : 0.72;
  if (w === 'storm') return tent ? 0.7 : 0.5;
  return tent ? 0.8 : 0.6;
}

export function startShow(s: S, gigId: number, playId: string, cast: Record<string, string>): string | null {
  const g = gigById(s, gigId);
  const play = PLAY_BY_ID[playId];
  if (!g || !play || s.showDue !== gigId || s.showing) return '现在不是开演的时候';
  if (!s.plays[playId]?.known) return '这出戏还没会';
  const bad = castIsValid(s, play, cast);
  if (bad) return bad;
  const aud = Math.round(g.audience * weatherAud(s) * (0.9 + rnd(s) * 0.2) * s.dayMods.aud * (0.9 + Math.min(s.fame, 600) / 3000));
  if (s.flags.soloShows > 0) {
    const y = actorById(s, 'yulan');
    if (y && canAppear(y) && !Object.values(cast).includes('yulan')) y.mood = clamp(y.mood - 10);
  }
  s.showing = {
    gigId,
    playId,
    cast,
    act: 0,
    acts: [],
    awaitRescue: false,
    tips: 0,
    audience: Math.max(20, aud),
    done: false,
    rush: s.dayMods.appl < 0,
    mods: { ...s.dayMods },
  };
  return null;
}

const LINES_GOOD = ['满堂喝彩，叫好声一浪高过一浪。', '台下鸦雀无声，唱到妙处才爆出彩声。', '掌声热烈，前排老人抹了抹眼角。'];
const LINES_MID = ['掌声平平，有人低头嗑瓜子。', '台下有人交头接耳，不算冷场。', '稀稀拉拉的掌声，该有的都有了。'];
const LINES_BAD = ['有人喊起了倒彩。', '台下一片嘘声，东家脸色不好看。', '冷场了，孩子在台下追打。'];

export function runAct(s: S): void {
  const sess = s.showing;
  if (!sess || sess.done || sess.awaitRescue || sess.act >= 3) return;
  const g = gigById(s, sess.gigId);
  if (!g) return;
  const play = PLAY_BY_ID[sess.playId];
  const ev = evalShow(s, g, play, sess.cast);
  const idx = sess.act;
  const noise = (rnd(s) - 0.5) * 12;
  const actW = idx === 0 ? -2 : idx === 1 ? 3 : 0;
  let applause = ev.expected + noise + actW + sess.mods.appl;
  // 台口专项要求
  if (g.type === 'temple' && idx === 0 && play.minutes < 90) applause -= 6;
  if (g.type === 'shop' && play.minutes > 100) applause -= 5;
  if (g.type === 'ancestral' && ev.match < 50) applause -= 6;
  const mistake = chance(s, ev.mistakeP);
  const res: ActResult = { idx, applause: clamp(applause), mistake, line: '' };
  if (mistake) {
    sess.awaitRescue = true;
    res.line = pickLine(s, ['台上突然忘了词，满场静了下来。', '一脚踩空，把子掉在台板上。', '胡琴起错了调，演员愣在原地。']);
  } else {
    res.line = pickLine(s, res.applause >= 75 ? LINES_GOOD : res.applause >= 50 ? LINES_MID : LINES_BAD);
    sess.act += 1;
  }
  sess.acts.push(res);
  if (!mistake && sess.act >= 3) finishShow(s);
}

function pickLine(s: S, arr: string[]): string {
  return arr[Math.floor(rnd(s) * arr.length)];
}

export type RescueChoice = 'bench' | 'gong' | 'push';

export function benchActor(s: S): Actor | null {
  const sess = s.showing;
  if (!sess) return null;
  const inCast = new Set(Object.values(sess.cast));
  const pool = s.actors.filter((a) => !inCast.has(a.id) && canAppear(a));
  pool.sort((a, b) => b.stage + (a.role === '丑角' ? 10 : 0) - (a.stage + (b.role === '丑角' ? 10 : 0)));
  return pool[0] ?? null;
}

export function rescue(s: S, choice: RescueChoice): void {
  const sess = s.showing;
  if (!sess || !sess.awaitRescue) return;
  const g = gigById(s, sess.gigId);
  const last = sess.acts[sess.acts.length - 1];
  const strict = g?.type === 'ancestral' ? 1.4 : 1;
  const prof = s.plays[sess.playId].prof;
  let ok = false;
  let delta = 0;
  if (choice === 'bench') {
    const b = benchActor(s);
    if (!b) {
      ok = false;
      delta = -14 * strict;
      last.line = '想找人救场，台下却没人能顶，只好硬挨着。';
    } else {
      const p = 0.5 + b.stage / 200;
      ok = chance(s, p);
      const clown = b.role === '丑角';
      if (ok) {
        delta = clown ? 10 : 5;
        last.line = clown ? `${b.name}一个现挂，把错处圆成了笑料，台下叫好！` : `${b.name}上台补了位，把戏接了下去。`;
      } else {
        delta = -12 * strict;
        last.line = `${b.name}顶上去，可也不熟这段，越补越乱。`;
      }
    }
  } else if (choice === 'gong') {
    ok = chance(s, 0.6);
    delta = ok ? -5 : -20 * strict;
    last.line = ok ? '乐师一阵急锣密鼓，把失误遮了过去。' : '锣鼓一响，反倒显得更乱了。';
  } else {
    ok = chance(s, 0.35 + prof / 200);
    delta = ok ? -3 : -25 * strict;
    last.line = ok ? '硬着头皮撑了下来，台风稳住了场。' : '硬撑没撑住，台下喊起了倒彩。';
  }
  last.rescued = ok ? 'ok' : 'bad';
  last.applause = clamp(last.applause + delta);
  sess.awaitRescue = false;
  sess.act += 1;
  if (sess.act >= 3) finishShow(s);
}

export function finishShow(s: S): void {
  const sess = s.showing;
  if (!sess || sess.done) return;
  const g = gigById(s, sess.gigId);
  if (!g) return;
  const play = PLAY_BY_ID[sess.playId];
  const appl = Math.round(sess.acts.reduce((a, b) => a + b.applause, 0) / Math.max(1, sess.acts.length));
  const mistakes = sess.acts.filter((a) => a.mistake).length;
  const typeBias = g.type === 'temple' ? 1.1 : g.type === 'duel' ? 1.2 : g.type === 'theatre' ? 0.7 : 1;
  const tips = Math.round(sess.audience * 0.8 * (appl / 100) * play.tip * typeBias);
  sess.tips = tips;
  sess.done = true;
  money(s, Math.round(tips * TIP_SHARE), `${VENUE_BY_ID[g.venue].name}打赏（扣分成后）`);
  g.shows.push({ day: s.day, playId: sess.playId, cast: sess.cast, applause: appl, audience: sess.audience, tips, mistakes });
  s.stats.shows += 1;
  s.stats.audience += sess.audience;
  s.stats.tips += tips;
  s.stats.applauseSum += appl;
  if (appl >= 80) s.stats.hits += 1;
  if (appl <= 40) s.stats.flops += 1;
  s.stats.starShows += 1;
  const ids = Object.values(sess.cast);
  if (ids.includes('yulan')) s.stats.starLead += 1;
  if (ids.includes('yulan') && s.flags.soloShows > 0) s.flags.soloShows -= 1;
  for (const id of ids) {
    const a = actorById(s, id);
    if (!a) continue;
    a.fatigue = clamp(a.fatigue + 22);
    a.mood = clamp(a.mood + (appl >= 70 ? 5 : appl < 45 ? -6 : 0));
    a.shows += 1;
    if (appl >= 80) a.fans = clamp(a.fans + 1);
  }
  s.plays[sess.playId].prof = clamp(s.plays[sess.playId].prof + 5);
  for (const ap of s.apprentices) ap.progress += 1;
  s.showDue = null;
  log(s, `《${play.name}》在${VENUE_BY_ID[g.venue].name}演毕：掌声 ${appl}，观众 ${sess.audience}，打赏 ¥${tips}（扣分成后 ¥${Math.round(tips * TIP_SHARE)}）`);
  if (g.shows.length >= g.days + (g.extraDays ?? 0) || s.day >= gigEnd(g)) settleGig(s, g);
  const castCsv = ids.join(',');
  if (appl >= 80 && g.type !== 'duel' && g.type !== 'theatre' && g.special !== 'charity' && g.special !== 'debt') pushEvent(s, makeEncore(s, g.id, sess.audience, appl, castCsv));
  const clown = ids.some((id) => actorById(s, id)?.role === '丑角' && (actorById(s, id)?.stage ?? 0) >= 80);
  if (appl >= 72 && (play.tags.includes('打戏') || clown) && chance(s, 0.3) && g.type !== 'theatre') pushEvent(s, makeCrowd(s, sess.audience, castCsv));
}

export function closeShow(s: S): void {
  if (s.showing?.done) s.showing = null;
}

export const gigLabel = (g: Gig): string => `${VENUE_BY_ID[g.venue].name}${GIG_TYPES[g.type].name}`;
