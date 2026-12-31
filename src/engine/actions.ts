import { APPRENTICE_FEE, APPRENTICE_NAME, COSTUME_PRICE, HIRE_ACTOR, PLAYS, PLAY_BY_ID, SKILLS, SKILL_BY_ID, SOUND_PRICE, TENT_PRICE, TRUCKS } from './data';
import { dateOf, isMarketDay } from './calendar';
import { endDay, fastForward, rehearse } from './day';
import { dismissEvent, resolveEvent } from './events';
import { acceptGig, cancelGig, declineGig, discountGig, giveFragment, haggleGig } from './gigs';
import { chance, clamp } from './rng';
import { acceptedGigs, actorById, log, money } from './state';
import type { S } from './state';
import { autoCast, closeShow, finishShow, rescue, runAct, startShow } from './show';
import type { RescueChoice } from './show';

export type MarketItem = 'van' | 'bus' | 'costume1' | 'costume2' | 'tent' | 'sound' | 'fixTruck' | 'fixCostume' | 'medicine' | 'frag' | 'musician' | 'hand' | 'yue';

export type Action =
  | { type: 'accept'; id: number }
  | { type: 'haggle'; id: number; pct: number }
  | { type: 'discount'; id: number }
  | { type: 'decline'; id: number }
  | { type: 'cancel'; id: number }
  | { type: 'endDay' }
  | { type: 'fast' }
  | { type: 'rehearse'; play: string }
  | { type: 'organize'; play: string }
  | { type: 'showStart'; gig: number; play: string; cast: Record<string, string> }
  | { type: 'showAct' }
  | { type: 'showAll' }
  | { type: 'showRescue'; choice: RescueChoice }
  | { type: 'showClose' }
  | { type: 'choose'; idx: number }
  | { type: 'dismiss' }
  | { type: 'rest' }
  | { type: 'autoRehearse' }
  | { type: 'borrow' }
  | { type: 'buy'; item: MarketItem }
  | { type: 'recruit' }
  | { type: 'soothe'; actor: string; mode: 'talk' | 'pay' | 'solo' }
  | { type: 'learn'; actor: string; skill: string; free?: boolean }
  | { type: 'sound' }
  | { type: 'tipSeen'; id: string };

export const MARKET_FRAG_PRICE = 500;

export function marketFrag(s: S): string | null {
  const locked = PLAYS.filter((p) => !s.plays[p.id].known);
  if (!locked.length) return null;
  return locked[dateOf(s.day).mi % locked.length].id;
}

function buy(s: S, item: MarketItem): string | null {
  if (!isMarketDay(s.day)) return '集市每月十五开张';
  const spend = (n: number, label: string): string | null => {
    if (s.cash < n) return '钱不够';
    money(s, -n, label);
    return null;
  };
  switch (item) {
    case 'van': {
      if (s.truck.kind !== 'old') return '已经不是二手卡车了';
      const e = spend(TRUCKS.van.price, '买厢式货车');
      if (e) return e;
      s.truck = { kind: 'van', cond: 88 };
      return '换了厢式货车，转场更快，也不容易抛锚。';
    }
    case 'bus': {
      if (s.truck.kind !== 'van') return '先买厢式货车';
      const e = spend(TRUCKS.bus.price, '买小客车+道具车');
      if (e) return e;
      s.truck = { kind: 'bus', cond: 92 };
      return '小客车载人，道具车装箱，转场又快又稳。';
    }
    case 'costume1':
    case 'costume2': {
      const lv = item === 'costume1' ? 1 : 2;
      if (s.costume !== lv - 1) return lv === 1 ? '已经是讲究行头了' : '先买讲究行头';
      const e = spend(COSTUME_PRICE[lv], lv === 1 ? '买讲究行头' : '买名班行头');
      if (e) return e;
      s.costume = lv as 1 | 2;
      return '一箱新行头，台上亮堂了不少。';
    }
    case 'tent': {
      if (s.tent) return '已经有雨棚了';
      const e = spend(TENT_PRICE, '防雨棚');
      if (e) return e;
      s.tent = true;
      return '防晒防雨棚到手，下雨天心里有底了。';
    }
    case 'sound': {
      if (s.sound) return '已经有音响了';
      const e = spend(SOUND_PRICE, '全套音响');
      if (e) return e;
      s.sound = true;
      return '一套音响，大场子不再费嗓子。';
    }
    case 'fixTruck': {
      const e = spend(600, '保养车辆');
      if (e) return e;
      s.truck.cond = clamp(s.truck.cond + 25);
      return '师傅把车从头到尾紧了一遍。';
    }
    case 'fixCostume': {
      if (s.costumeDamaged <= 0) return '行头好好的';
      const e = spend(1200, '修补行头');
      if (e) return e;
      s.costumeDamaged = 0;
      return '裁缝连夜修补，行头保住了。';
    }
    case 'medicine': {
      const a = s.actors.find((x) => x.sick > 0);
      if (!a) return '班里没人病着';
      const e = spend(200, '买药材');
      if (e) return e;
      a.sick = 0;
      return `${a.name}喝了药，好多了。`;
    }
    case 'frag': {
      const id = marketFrag(s);
      if (!id) return '该有的戏都有了';
      const e = spend(MARKET_FRAG_PRICE, `买残卷《${PLAY_BY_ID[id].name}》`);
      if (e) return e;
      giveFragment(s, id);
      return `买下一卷《${PLAY_BY_ID[id].name}》残本。`;
    }
    case 'musician': {
      if (s.musicians >= 4) return '乐师已经够了';
      const e = spend(600, '请笛师/唢呐');
      if (e) return e;
      s.musicians += 1;
      return '请了一位笛师，吹打更丰满了。';
    }
    case 'hand': {
      if (s.hands >= 2) return '杂工已经够了';
      const e = spend(300, '请杂工');
      if (e) return e;
      s.hands += 1;
      return '多一双手，搭台装车快多了。';
    }
    case 'yue': {
      if (s.actors.some((a) => a.id === 'yue')) return '月娥已经在班里了';
      s.actors.push(HIRE_ACTOR());
      return '月娥加入了班子，月包银 ¥1,600。';
    }
  }
}

/** 就地修改 s，返回要提示给玩家的话（没有则 null） */
export function apply(s: S, a: Action): string | null {
  switch (a.type) {
    case 'accept':
      return acceptGig(s, a.id);
    case 'haggle':
      return haggleGig(s, a.id, a.pct);
    case 'discount':
      return discountGig(s, a.id);
    case 'decline':
      declineGig(s, a.id);
      return null;
    case 'cancel':
      return cancelGig(s, a.id);
    case 'endDay':
      return endDay(s);
    case 'fast': {
      const n = fastForward(s);
      return n === 0 ? endDay(s) : null;
    }
    case 'rehearse':
      return rehearse(s, a.play);
    case 'organize': {
      const p = PLAY_BY_ID[a.play];
      const st = s.plays[a.play];
      if (!p || st.known) return '这出戏已经会了';
      if (st.frags < p.need) return `残卷不够，还差 ${p.need - st.frags} 卷`;
      if (s.slots < 2) return '整理一出戏要 2 个时段';
      if (s.cash < 200) return '纸张装订费 ¥200 不够';
      money(s, -200, `整理《${p.name}》`);
      s.slots -= 2;
      st.frags -= p.need;
      st.known = true;
      st.prof = 20;
      log(s, `📜 整理出新戏《${p.name}》`);
      return `《${p.name}》整理成了！熟练度 20，快排一排。`;
    }
    case 'showStart':
      return startShow(s, a.gig, a.play, a.cast);
    case 'showAct':
      runAct(s);
      return null;
    case 'showAll': {
      if (!s.showing) return null;
      let guard = 0;
      while (s.showing && !s.showing.done && guard++ < 10) {
        if (s.showing.awaitRescue) rescue(s, 'bench');
        else runAct(s);
      }
      if (s.showing && !s.showing.done) finishShow(s);
      return null;
    }
    case 'showRescue':
      rescue(s, a.choice);
      return null;
    case 'showClose':
      closeShow(s);
      return null;
    case 'choose':
      resolveEvent(s, a.idx);
      return null;
    case 'dismiss':
      dismissEvent(s);
      return null;
    case 'rest':
      s.rest = !s.rest;
      log(s, s.rest ? '戏班歇班了：只发一半包银，不接新台口' : '戏班复工');
      return null;
    case 'autoRehearse':
      s.opts.autoRehearse = !s.opts.autoRehearse;
      return null;
    case 'sound':
      s.opts.sound = !s.opts.sound;
      return null;
    case 'tipSeen':
      if (!s.flags.seenTips.includes(a.id)) s.flags.seenTips.push(a.id);
      return null;
    case 'borrow':
      if (s.flags.borrowed) return '情义钱借过一回了';
      s.flags.borrowed = true;
      s.flags.borrowedOwed = true;
      money(s, 5000, '向老东家借情义钱');
      return '老东家拍拍你的肩：“下个旺季，来给我唱一场堂会就行。”';
    case 'buy':
      return buy(s, a.item);
    case 'recruit': {
      if (s.apprentices.length >= 2) return '班里带不了更多学徒';
      if (s.cash < APPRENTICE_FEE) return `拜师礼 ¥${APPRENTICE_FEE} 不够`;
      const name = s.apprentices.length === 0 && s.gradCount === 0 ? APPRENTICE_NAME : `小${['柱', '毛', '豆', '虎'][s.apprentices.length + s.gradCount]}`;
      money(s, -APPRENTICE_FEE, `拜师礼（${name}）`);
      s.apprentices.push({ id: `ap${s.day}${s.apprentices.length}`, name, progress: 0, mentor: s.actors.some((x) => x.id === 'asi') ? 'asi' : s.actors[0].id });
      return `${name}拜了师，在班里跟班学艺。`;
    }
    case 'soothe': {
      const x = actorById(s, a.actor);
      if (!x) return null;
      if (a.mode === 'pay') {
        if (s.cash < 1000) return '钱不够';
        money(s, -1000, `给${x.name}加钱`);
        x.strike = false;
        x.mood = clamp(x.mood + 20);
        return `${x.name}收了红包，回台上去了。`;
      }
      if (a.mode === 'solo') {
        s.flags.soloShows = 3;
        x.strike = false;
        x.mood = clamp(x.mood + 20);
        return `${x.name}答应复工，条件是接下来几场要挑大梁。`;
      }
      if (chance(s, 0.45 + x.loyalty / 300)) {
        x.strike = false;
        x.mood = clamp(x.mood + 10);
        return `好话说了一箩筐，${x.name}总算消了气。`;
      }
      x.mood = clamp(x.mood - 3);
      return `${x.name}不吃这一套，再想想别的办法。`;
    }
    case 'learn': {
      const x = actorById(s, a.actor);
      const sk = SKILL_BY_ID[a.skill];
      if (!x || !sk) return null;
      if (x.skills.length >= 2) return '一个人最多学两项绝活';
      if (s.actors.some((y) => y.skills.includes(sk.id))) return '这项绝活班里已经有人会了';
      if (x.role !== sk.role && x.alt !== sk.role) return `「${sk.name}」是${sk.role}的功夫`;
      if (a.free) {
        if (s.flags.skillToken <= 0) return '没有偷师机会';
        s.flags.skillToken -= 1;
      } else {
        if (s.fame < 300) return '孙婆婆只见「名班」的人';
        if (s.cash < 1500) return '束脩 ¥1,500 不够';
        if (s.slots < 2) return '学艺要 2 个时段';
        money(s, -1500, `拜孙婆婆学${sk.name}`);
        s.slots -= 2;
      }
      x.skills.push(sk.id);
      log(s, `✨ ${x.name}学会了「${sk.name}」`);
      return `${x.name}学会了「${sk.name}」！`;
    }
  }
}

export function reduce(state: S, a: Action): { state: S; msg: string | null } {
  const s = structuredClone(state);
  const msg = apply(s, a);
  return { state: s, msg };
}

export function showAutoCast(s: S, playId: string): Record<string, string> {
  return autoCast(s, PLAY_BY_ID[playId]);
}

export const nextAccepted = (s: S) => acceptedGigs(s)[0];
export { SKILLS };
