import { PLAYS, PLAY_BY_ID, SKILLS, VENUES, VENUE_BY_ID } from './data';
import { acceptGig, addFame, cancelGig, createDuel, declineGig, genOffer } from './gigs';
import { chance, clamp, pick, ri, weighted } from './rng';
import { acceptedGigs, actorById, closeEvent, gigById, log, mkEvent, money, pushEvent } from './state';
import type { S } from './state';
import type { PendingEvent } from './types';

interface Def {
  id: string;
  weight: (s: S) => number;
  cooldown: number;
  make: (s: S) => PendingEvent | null;
  resolve: (s: S, idx: number, ctx: PendingEvent['ctx']) => string;
}

const yen = (n: number): string => `¥${Math.round(n).toLocaleString('zh-CN')}`;

/* ───────── 1 台柱闹别扭 ───────── */
const diva: Def = {
  id: 'diva',
  cooldown: 50,
  weight: (s) => {
    const a = actorById(s, 'yulan');
    if (!a || a.strike || s.day < 30) return 0;
    return a.mood < 60 ? 3 : 0.7;
  },
  make: (s) =>
    mkEvent('diva', '台柱闹别扭', '筱玉兰把梳妆匣往桌上一放：“同台的小丫头都有人伺候，我呢？这班子到底还认不认我这个台柱？”', [
      { label: '加钱安抚', hint: '一次 ¥1,500，月包银 +¥200', disabled: s.cash < 1500 ? '资金不足' : undefined },
      { label: '给她专场', hint: '接下来 3 场让她挑大梁' },
      { label: '让陈长庚去劝', hint: '看老生的面子和人品' },
      { label: '不理会', hint: '可能当场罢演' },
    ]),
  resolve: (s, idx) => {
    const a = actorById(s, 'yulan');
    if (!a) return '人已经不在班里了。';
    if (idx === 0) {
      money(s, -1500, '给筱玉兰加钱');
      a.wage += 200;
      a.mood = clamp(a.mood + 28);
      return '筱玉兰收了红包，脸上总算有了笑模样。月包银 +¥200。';
    }
    if (idx === 1) {
      s.flags.soloShows = 3;
      a.mood = clamp(a.mood + 22);
      return '她点了头：“那就看我的。”接下来 3 场演出，要让她上台。';
    }
    if (idx === 2) {
      const c = actorById(s, 'changgeng');
      const p = c && !c.strike ? 0.45 + c.stage / 220 : 0.15;
      if (chance(s, p)) {
        a.mood = clamp(a.mood + 18);
        return '陈长庚端着茶坐了半个时辰，也不知说了什么，筱玉兰气顺了。';
      }
      a.strike = true;
      return '陈长庚的话没劝住，她反倒更气，闹着罢演！在「戏班」页给她顺毛。';
    }
    a.mood = clamp(a.mood - 18);
    if (chance(s, 0.5)) {
      a.strike = true;
      return '她甩了水袖就回屋，罢演了！在「戏班」页给她顺毛。';
    }
    return '她冷着脸，没再说话。士气不太好。';
  },
};

/* ───────── 2 对台戏约战 ───────── */
const duel: Def = {
  id: 'duel',
  cooldown: 60,
  weight: (s) => (s.fame >= 100 && s.day < 320 && !s.gigs.some((g) => (g.status === 'open' || g.status === 'accepted') && g.type === 'duel') ? 2.2 : 0),
  make: (s) => {
    const pool = VENUES.filter((v) => v.tier === 1 && v.stage);
    const v = pick(s, pool);
    const g = createDuel(s, 'duel', v.id, s.day + 8, s.day + 16);
    if (!g) return null;
    return mkEvent('duel', '对台戏约战', `邻县同乐班的赵掌柜下了战书：${v.name}，三天对台戏，赢家拿双份。战书已放在台口情报板上。`, [
      { label: '应战', hint: '直接接下这单' },
      { label: '婉拒', hint: '声望 -1' },
    ], { gig: g.id });
  },
  resolve: (s, idx, ctx) => {
    const id = Number(ctx.gig);
    if (idx === 0) {
      const err = acceptGig(s, id);
      return err ? `想应战，但：${err}。战书还留在台口板上。` : '战书接下了！好好排戏，别丢了春和班的脸。';
    }
    declineGig(s, id);
    addFame(s, -1);
    return '你婉拒了。赵掌柜哼了一声：“怕了？”';
  },
};

/* ───────── 5 东家压价 ───────── */
export function makeSqueeze(s: S, gigId: number): PendingEvent | null {
  const g = gigById(s, gigId);
  if (!g) return null;
  const v = VENUE_BY_ID[g.venue];
  return mkEvent('squeeze', '东家压价', `「${v.name}」的东家托人捎话：“这两年收成不好，包场价能不能压一压？”（现价 ${yen(g.budget)}）`, [
    { label: '接受压价', hint: '包场价 -15%，东家记你个情' },
    { label: '还价', hint: '压 5% 就好，看东家买不买账' },
    { label: '拒单', hint: '退订金，声望 -1，可能丢庙会档期' },
  ], { gig: gigId });
}
const squeeze: Def = {
  id: 'squeeze',
  cooldown: 25,
  weight: (s) => (acceptedGigs(s).some((g) => !g.special && g.budget >= 2000 && g.start >= s.day + 3 && g.start <= s.day + 20 && !s.flags.cool[`sq${g.id}`]) ? 1.6 : 0),
  make: (s) => {
    const g = acceptedGigs(s).find((x) => !x.special && x.budget >= 2000 && x.start >= s.day + 3 && x.start <= s.day + 20 && !s.flags.cool[`sq${x.id}`]);
    if (!g) return null;
    s.flags.cool[`sq${g.id}`] = 1;
    return makeSqueeze(s, g.id);
  },
  resolve: (s, idx, ctx) => {
    const g = gigById(s, Number(ctx.gig));
    if (!g || g.status !== 'accepted') return '这单已经不在了。';
    if (idx === 0) {
      g.budget = Math.round((g.budget * 0.85) / 100) * 100;
      if (g.venue === 'liuhe') s.rel.zhou += 1;
      return `按 ${yen(g.budget)} 唱。东家松了口气。`;
    }
    if (idx === 1) {
      const p = clamp(0.45 + s.fame / 900, 0.3, 0.8);
      if (chance(s, p)) {
        g.budget = Math.round((g.budget * 0.95) / 100) * 100;
        return `东家勉强答应，价钱压到 ${yen(g.budget)}。`;
      }
      const msg = cancelGig(s, g.id, 1);
      return `东家恼了，把单撤了。${msg ?? ''}`;
    }
    cancelGig(s, g.id, 1);
    if (g.venue === 'liuhe') s.rel.zhou -= 2;
    return '退了订金，声望 -1。庙会会首那边，怕是要记仇了。';
  },
};

/* ───────── 6 徒弟偷学 ───────── */
function giveRandomSkill(s: S): string | null {
  const owned = new Set(s.actors.flatMap((a) => a.skills));
  const options = SKILLS.filter((k) => !owned.has(k.id));
  if (!options.length) return null;
  const sk = pick(s, options);
  const who = s.actors.find((a) => a.role === sk.role && a.skills.length < 2 && !a.strike);
  if (!who) return null;
  who.skills.push(sk.id);
  return `${who.name} 学会了「${sk.name}」`;
}
const steal: Def = {
  id: 'steal',
  cooldown: 90,
  weight: (s) => (s.apprentices.length > 0 && s.fame >= 300 ? 1.2 : 0),
  make: (s) =>
    mkEvent('steal', '徒弟偷学', `${s.apprentices[0].name} 溜去看同行排戏，偷学了人家一手绝活，被当场撞见，对方班主找上门来。`, [
      { label: '赔礼 ¥500', hint: '对方消气，还指点了窍门', disabled: s.cash < 500 ? '资金不足' : undefined },
      { label: '登门道歉', hint: '声望 -2，手艺不留' },
    ]),
  resolve: (s, idx) => {
    if (idx === 0) {
      money(s, -500, '赔礼');
      const r = giveRandomSkill(s);
      s.apprentices[0].progress += 12;
      return r ? `对方收了礼，还拉着手讲了半夜。${r}。` : '对方收了礼，拉着手讲了半夜。学徒长了见识。';
    }
    addFame(s, -2);
    return '你领着学徒登门赔了不是。手艺没留下，但没结下梁子。';
  },
};

/* ───────── 7 名角被挖 ───────── */
const poach: Def = {
  id: 'poach',
  cooldown: 45,
  weight: (s) => (s.day >= 45 && s.actors.some((a) => a.fans >= 60 && !a.grad) ? 0.8 + s.restMonths * 1.5 : 0),
  make: (s) => {
    const a = [...s.actors].filter((x) => x.fans >= 60).sort((x, y) => x.loyalty - y.loyalty)[0];
    if (!a) return null;
    return mkEvent('poach', '名角被挖', `州里的大班托人递话，想请${a.name}过去，开出的包银比你这儿高出一截。${a.name}没吭声，只是最近总在望远处。`, [
      { label: '涨包银 15%', hint: `月包银 ${yen(a.wage)} → ${yen(a.wage * 1.15)}` },
      { label: '给分成', hint: '包银 +8%，忠心 +20' },
      { label: '写戏单主推', hint: `¥300，名气 +5，忠心 +15`, disabled: s.cash < 300 ? '资金不足' : undefined },
      { label: '放人，收违约金', hint: '+¥3,000，人走了' },
    ], { actor: a.id });
  },
  resolve: (s, idx, ctx) => {
    const a = actorById(s, String(ctx.actor));
    if (!a) return '人已经不在班里了。';
    if (idx === 3) {
      s.actors = s.actors.filter((x) => x.id !== a.id);
      money(s, 3000, `${a.name}违约金`);
      s.morale = clamp(s.morale - 8);
      return `${a.name}走了。班子里少了一副好嗓子，账上多了 ¥3,000。`;
    }
    if (idx === 0) a.wage = Math.round((a.wage * 1.15) / 10) * 10;
    if (idx === 1) {
      a.wage = Math.round((a.wage * 1.08) / 10) * 10;
      a.loyalty = clamp(a.loyalty + 20);
    }
    if (idx === 2) {
      money(s, -300, '戏单主推');
      a.fans = clamp(a.fans + 5);
      a.loyalty = clamp(a.loyalty + 15);
    }
    const stay = clamp(0.55 + a.loyalty / 200, 0.3, 0.95);
    if (chance(s, stay)) {
      a.loyalty = clamp(a.loyalty + 8);
      return `${a.name}想了一夜，第二天照常上了台。`;
    }
    s.actors = s.actors.filter((x) => x.id !== a.id);
    s.morale = clamp(s.morale - 10);
    return `${a.name}还是走了，只留下一句“多谢班主”。`;
  },
};

/* ───────── 9 义演请柬 ───────── */
const charity: Def = {
  id: 'charity',
  cooldown: 80,
  weight: (s) => (s.day >= 40 && s.day < 320 && !s.rest ? 0.9 : 0),
  make: (s) => {
    const pool = VENUES.filter((v) => v.tier === 1);
    const v = pick(s, pool);
    const g = genOffer(s, { type: 'ancestral', venue: v.id, days: 2, budget: 0, special: 'charity', startMin: s.day + 6, startMax: s.day + 12 });
    if (!g) return null;
    g.host = '乡亲们';
    g.note = '山里闹了灾，乡亲们想请班子义演一场，不收钱，只图个安慰。';
    g.deadline = g.start - 3;
    return mkEvent('charity', '义演请柬', `${v.name}遭了灾，乡亲们请春和班去义演，分文不取。唱下来要耗两天吃住，得的是声望和乡情。`, [
      { label: '去义演', hint: '声望 +15，贴两天吃住' },
      { label: '婉拒' },
    ], { gig: g.id });
  },
  resolve: (s, idx, ctx) => {
    const id = Number(ctx.gig);
    if (idx === 0) {
      const err = acceptGig(s, id);
      return err ? `想去，但：${err}。请柬留在台口板上。` : '消息传出去，乡亲们都说春和班仁义。';
    }
    declineGig(s, id);
    return '你婉拒了，托人带去二十个馒头。';
  },
};

/* ───────── 10 文旅局邀请 ───────── */
const culture: Def = {
  id: 'culture',
  cooldown: 200,
  weight: (s) => (s.fame >= 300 && s.flags.resident === 0 && s.day < 300 ? 1.3 : 0),
  make: (s) => {
    const busy = acceptedGigs(s).some((g) => g.start <= s.day + 36);
    return mkEvent('culture', '文旅局邀请', '文旅局的人带着合同来了：景区古戏台要一个固定班子驻场 30 天，稳定收入 ¥16,000，不过这一个月里不能再接乡里的台口。', [
      { label: '去景区驻场', hint: '30 天，+¥16,000，声望 +5', disabled: busy ? '30 天内已有排好的台口' : undefined },
      { label: '婉拒', hint: '乡里台口更自由' },
    ]);
  },
  resolve: (s, idx) => {
    if (idx === 0) {
      s.flags.resident = s.day + 30;
      s.flags.residentPaid = false;
      return '签了合同。接下来 30 天，春和班在景区的古戏台上天天开锣。';
    }
    s.flags.resident = -1;
    return '你婉拒了。文旅局的人留下名片，说“以后还有机会”。';
  },
};

/* ───────── 11 老戏本被收 ───────── */
const oldscript: Def = {
  id: 'oldscript',
  cooldown: 40,
  weight: (s) => (s.day >= 20 && PLAYS.some((p) => !s.plays[p.id].known) ? 1.2 : 0),
  make: (s) => {
    const locked = PLAYS.filter((p) => !s.plays[p.id].known);
    const p = pick(s, locked);
    return mkEvent('oldscript', '老戏本被收', `旧书摊的老头神神秘秘地掏出一叠发黄的纸，说是《${p.name}》的残本。真假难辨，开价不低。`, [
      { label: '低价收 ¥300', hint: '碰运气，一半是假的', disabled: s.cash < 300 ? '资金不足' : undefined },
      { label: '高价收 ¥900', hint: '保真', disabled: s.cash < 900 ? '资金不足' : undefined },
      { label: '不收' },
    ], { play: p.id });
  },
  resolve: (s, idx, ctx) => {
    const id = String(ctx.play);
    const name = PLAY_BY_ID[id].name;
    if (idx === 0) {
      money(s, -300, '收旧书摊残本');
      if (chance(s, 0.5)) {
        s.plays[id].frags += 1;
        return `运气不错，《${name}》的残本是真的！`;
      }
      return '拿回去一翻，是后人胡编的，白花了钱。';
    }
    if (idx === 1) {
      money(s, -900, '收旧书摊残本');
      s.plays[id].frags += 1;
      return `老头没骗人，《${name}》残本入了箱。`;
    }
    return '你摇摇头走了。';
  },
};

/* ───────── 触发型事件 ───────── */
export function makeRain(s: S, gigId: number): PendingEvent {
  const g = gigById(s, gigId);
  return mkEvent('rain', '暴雨冲台', `${g ? VENUE_BY_ID[g.venue].name : ''}下起大雨，棚布吃了水，台板打滑。离开锣只剩半个时辰。`, [
    { label: '花 ¥500 加固棚布', hint: '观众少一成，发挥不受影响', disabled: s.cash < 500 ? '资金不足' : undefined },
    { label: '冒雨开演', hint: '观众少三成，发挥 -5' },
    { label: '改期一天', hint: '多贴一天吃住，东家不快', disabled: g && (g.type === 'duel' || g.type === 'theatre') ? '这类台口改不了期' : undefined },
  ], { gig: gigId });
}
function resolveRain(s: S, idx: number, ctx: PendingEvent['ctx']): string {
  const g = gigById(s, Number(ctx.gig));
  if (idx === 0) {
    money(s, -500, '加固棚布');
    s.dayMods.aud *= 0.9;
    return '伙计们爬上爬下，把棚布绑得结结实实。';
  }
  if (idx === 1) {
    s.dayMods.aud *= 0.7;
    s.dayMods.appl -= 5;
    return '台板湿滑，演员小心翼翼。观众撑着伞来了不少。';
  }
  if (g) {
    g.extraDays = (g.extraDays ?? 0) + 1;
    s.showDue = null;
    addFame(s, -1);
    return '改成明天开锣。东家很不痛快，今天只好干等。';
  }
  return '';
}

export function makeSoak(s: S): PendingEvent {
  return mkEvent('soak', '行头泡水', '转场路上遇雨，装戏箱的车厢漏了水，几箱戏服和头面湿了个透。', [
    { label: '花 ¥1,200 修补', disabled: s.cash < 1200 ? '资金不足' : undefined },
    { label: '先晾着', hint: '14 天内接不了祠堂、剧院、对台戏' },
  ]);
}
function resolveSoak(s: S, idx: number): string {
  if (idx === 0) {
    money(s, -1200, '修补行头');
    return '请了裁缝连夜熨烫修补，行头保住了。';
  }
  s.costumeDamaged = 14;
  return '先晾在后院。这段日子高规格台口是接不了了。';
}

export function makeEncore(s: S, gigId: number, aud: number, appl: number, cast: string): PendingEvent {
  const g = gigById(s, gigId);
  const base = g?.type === 'birthday' ? ri(s, 400, 1000) : ri(s, 300, 800);
  const fee = Math.round(base / 50) * 50;
  void appl;
  return mkEvent('encore', '庙会加演', `掌声如潮，东家起身作揖：“再唱一出吧，加演钱照付！”（观众 ${aud} 人）`, [
    { label: `加演一出 +${yen(fee)}`, hint: '角儿体力消耗，声望 +1' },
    { label: '谢幕收场' },
  ], { fee, cast });
}
function resolveEncore(s: S, idx: number, ctx: PendingEvent['ctx']): string {
  if (idx !== 0) return '你向东家作揖：“留个念想，下回再唱。”';
  money(s, Number(ctx.fee), '加演费');
  for (const id of String(ctx.cast).split(',')) {
    const a = actorById(s, id);
    if (a) a.fatigue = clamp(a.fatigue + 12);
  }
  addFame(s, 1);
  return `又唱了一出，加演费 ${yen(Number(ctx.fee))} 到手。`;
}

export function makeCrowd(_s: S, aud: number, cast: string): PendingEvent {
  const bonus = Math.round(aud * 0.35);
  return mkEvent('crowd', '观众冲戏', '台下有人起哄：“再来一个！再来一个！”丑角一个现挂，把满场逗得直拍大腿。', [
    { label: `再来一段 +${yen(bonus)}`, hint: '打赏再添一笔，角儿累点' },
    { label: '见好就收', hint: '声望 +1' },
  ], { bonus, cast });
}
function resolveCrowd(s: S, idx: number, ctx: PendingEvent['ctx']): string {
  if (idx === 0) {
    money(s, Math.round(Number(ctx.bonus) * 0.6), '观众起哄加赏');
    for (const id of String(ctx.cast).split(',')) {
      const a = actorById(s, id);
      if (a) a.fatigue = clamp(a.fatigue + 8);
    }
    return '一段接一段，铜板像雨一样往台上扔。';
  }
  addFame(s, 1);
  return '留一分余味，台下反而叫得更响。';
}

const RANDOM: Def[] = [diva, duel, squeeze, steal, poach, charity, culture, oldscript];
const ALL: Record<string, Def> = {
  ...Object.fromEntries(RANDOM.map((d) => [d.id, d])),
  rain: { id: 'rain', weight: () => 0, cooldown: 0, make: () => null, resolve: resolveRain },
  soak: { id: 'soak', weight: () => 0, cooldown: 0, make: () => null, resolve: (s, i) => resolveSoak(s, i) },
  encore: { id: 'encore', weight: () => 0, cooldown: 0, make: () => null, resolve: resolveEncore },
  crowd: { id: 'crowd', weight: () => 0, cooldown: 0, make: () => null, resolve: resolveCrowd },
};
export const EVENT_COUNT = Object.keys(ALL).length;

export function rollRandomEvent(s: S, force = false): boolean {
  if (s.pending || s.showDue != null) return false;
  if (!force && !chance(s, 0.11)) return false;
  const cands = RANDOM.filter((d) => (s.flags.cool[d.id] ?? -999) + d.cooldown <= s.day);
  const d = weighted(s, cands, (x) => x.weight(s));
  if (!d) return false;
  const ev = d.make(s);
  if (!ev) return false;
  s.flags.cool[d.id] = s.day;
  pushEvent(s, ev);
  s.attn = s.attn ?? `事件：${ev.title}`;
  return true;
}

export function resolveEvent(s: S, idx: number): void {
  const p = s.pending;
  if (!p || p.result != null) return;
  const c = p.choices[idx];
  if (!c || c.disabled) return;
  const d = ALL[p.id];
  const r = d ? d.resolve(s, idx, p.ctx) : '';
  p.result = r;
  log(s, `【${p.title}】${r}`);
}

export function dismissEvent(s: S): void {
  if (s.pending?.result != null) closeEvent(s);
}
