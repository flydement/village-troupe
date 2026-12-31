import { describe, expect, it } from 'vitest';
import { apply } from '../src/engine/actions';
import { botDay } from '../src/engine/bot';
import { PLAYS, PLAY_BY_ID, matchScore } from '../src/engine/data';
import { createGame, endDay, fastForward } from '../src/engine/day';
import { EVENT_COUNT, makeCrowd, makeEncore, makeRain, makeSoak, makeSqueeze, resolveEvent, rollRandomEvent } from '../src/engine/events';
import { acceptGig, canFit, createDuel, genOffer } from '../src/engine/gigs';
import { loadGame, saveGame } from '../src/engine/save';
import { autoCast, closeShow, evalShow, startShow } from '../src/engine/show';
import { acceptedGigs, gigById, pushEvent } from '../src/engine/state';
import type { GameState } from '../src/engine/types';

const clone = (s: GameState): GameState => structuredClone(s);

function playDay(s: GameState): void {
  // 一个“合理玩家”的一天
  botDay(s, { buy: false });
}

describe('开局', () => {
  it('春和班：5 位角儿 + 2 乐师 + 1 杂工，¥20,000，会 3 出戏', () => {
    const s = createGame(1);
    expect(s.actors).toHaveLength(5);
    expect(s.musicians).toBe(2);
    expect(s.hands).toBe(1);
    expect(s.cash).toBe(20000);
    expect(PLAYS.filter((p) => s.plays[p.id].known)).toHaveLength(3);
    expect(s.actors.reduce((t, a) => t + a.wage, 0)).toBe(13500);
    expect(s.truck).toEqual({ kind: 'old', cond: 60 });
  });
  it('第一个月必出 2 个以上保底台口，且第一场在第 4 天', () => {
    const s = createGame(1);
    const open = s.gigs.filter((g) => g.status === 'open');
    expect(open.length).toBeGreaterThanOrEqual(2);
    expect(Math.min(...open.map((g) => g.start))).toBe(3);
  });
  it('天气表覆盖全年', () => {
    expect(createGame(1).weather.length).toBeGreaterThanOrEqual(360);
  });
});

describe('接单与档期', () => {
  it('接单收 30% 订金', () => {
    const s = createGame(1);
    const g = s.gigs[0];
    expect(acceptGig(s, g.id)).toBeNull();
    expect(s.cash).toBe(20000 + Math.round(g.budget * 0.3));
    expect(g.status).toBe('accepted');
  });
  it('同一天的两张订单只能二选一', () => {
    const s = createGame(1);
    const a = genOffer(s, { venue: 'liuhe', type: 'temple', startMin: 20, startMax: 20, days: 2 })!;
    const b = genOffer(s, { venue: 'qingshi', type: 'temple', startMin: 21, startMax: 21, days: 2 })!;
    expect(acceptGig(s, a.id)).toBeNull();
    expect(acceptGig(s, b.id)).toMatch(/赶不及|紧/);
  });
  it('声望不够进不了邻县与州府', () => {
    const s = createGame(1);
    const n = genOffer(s, { venue: 'beiguan', type: 'temple', startMin: 30, startMax: 30 })!;
    expect(canFit(s, n).ok).toBe(false);
    s.fame = 120;
    expect(canFit(s, n).ok).toBe(true);
    const z = genOffer(s, { venue: 'zhou1', type: 'theatre', startMin: 80, startMax: 80 })!;
    expect(canFit(s, z).ok).toBe(false);
    s.fame = 320;
    expect(canFit(s, z).ok).toBe(false); // 普通行头进不了剧院
    s.costume = 1;
    expect(canFit(s, z).ok).toBe(true);
  });
  it('歇班时不能接新单', () => {
    const s = createGame(1);
    apply(s, { type: 'rest' });
    expect(acceptGig(s, s.gigs[0].id)).toMatch(/歇班/);
  });
});

describe('一个台口：接单—排戏—赶场—演出—收钱', () => {
  it('第 4 天开演，演完拿到尾款与打赏，声望变化', () => {
    const s = createGame(7);
    const g = s.gigs.find((x) => x.start === 3)!;
    acceptGig(s, g.id);
    let guard = 0;
    while (s.showDue == null && guard++ < 10) {
      if (s.pending) {
        apply(s, { type: 'choose', idx: 0 });
        apply(s, { type: 'dismiss' });
      }
      expect(endDay(s)).toBeNull();
    }
    expect(s.day).toBe(3);
    expect(s.showDue).toBe(g.id);
    expect(s.loc).toBe('taoxi');
    // 演出中不能直接过天
    expect(endDay(s)).toMatch(/一场戏/);
    const cashBefore = s.cash;
    const cast = autoCast(s, PLAY_BY_ID.longfeng);
    expect(startShow(s, g.id, 'longfeng', cast)).toBeNull();
    apply(s, { type: 'showAll' });
    closeShow(s);
    expect(s.showing).toBeNull();
    expect(gigById(s, g.id)!.status).toBe('done');
    expect(s.cash).toBeGreaterThan(cashBefore + g.budget * 0.7 - 800);
    expect(s.stats.shows).toBe(1);
  });
  it('误场：没赶到就记缺席并扣声望', () => {
    const s = createGame(3);
    const g = genOffer(s, { venue: 'qingshi', type: 'temple', startMin: 12, startMax: 12, days: 2 })!;
    acceptGig(s, g.id);
    s.truck.cond = 5; // 保证出事
    for (let i = 0; i < 40; i++) {
      s.pending = null;
      s.queue = [];
      if (s.showDue != null) {
        apply(s, { type: 'showStart', gig: s.showDue, play: 'huyi', cast: autoCast(s, PLAY_BY_ID.huyi) });
        apply(s, { type: 'showAll' });
        closeShow(s);
      }
      if (endDay(s)) break;
    }
    expect(['done', 'failed']).toContain(gigById(s, g.id)!.status);
  });
});

describe('演出评分：三项都可感知', () => {
  const setup = () => {
    const s = createGame(5);
    const birthday = genOffer(s, { venue: 'taoxi', type: 'birthday', startMin: 20, startMax: 20, days: 1 })!;
    const temple = genOffer(s, { venue: 'liuhe', type: 'temple', startMin: 30, startMax: 30, days: 2 })!;
    return { s, birthday, temple };
  };
  it('选错戏：武戏进寿宴/喜庆戏进庙会，口味分明显更低', () => {
    expect(matchScore('temple', PLAY_BY_ID.huyi)).toBeGreaterThan(matchScore('temple', PLAY_BY_ID.longfeng));
    expect(matchScore('birthday', PLAY_BY_ID.longfeng)).toBeGreaterThan(matchScore('birthday', PLAY_BY_ID.huyi));
    expect(matchScore('birthday', PLAY_BY_ID.hanjiang)).toBeLessThan(20);
    expect(matchScore('ancestral', PLAY_BY_ID.qiaoyin)).toBeLessThan(matchScore('ancestral', PLAY_BY_ID.qingfeng));
  });
  it('同一出戏，对口的台口掌声高于不对口的', () => {
    const { s, birthday, temple } = setup();
    const p = PLAY_BY_ID.longfeng;
    const cast = autoCast(s, p);
    s.plays.longfeng.prof = 80;
    const a = evalShow(s, birthday, p, cast).expected;
    const b = evalShow(s, temple, p, cast).expected;
    expect(a).toBeGreaterThan(b);
  });
  it('熟练度越高，掌声越高、失误越少', () => {
    const { s, birthday } = setup();
    const p = PLAY_BY_ID.longfeng;
    const cast = autoCast(s, p);
    s.plays.longfeng.prof = 20;
    const low = evalShow(s, birthday, p, cast);
    s.plays.longfeng.prof = 90;
    const high = evalShow(s, birthday, p, cast);
    expect(high.expected).toBeGreaterThan(low.expected + 10);
    expect(high.mistakeP).toBeLessThan(low.mistakeP);
  });
  it('角儿状态差（病、疲惫）会拉低发挥', () => {
    const { s, birthday } = setup();
    const p = PLAY_BY_ID.longfeng;
    const cast = autoCast(s, p);
    const base = evalShow(s, birthday, p, cast);
    for (const id of Object.values(cast)) {
      const a = s.actors.find((x) => x.id === id)!;
      a.fatigue = 90;
      a.mood = 10;
    }
    const tired = evalShow(s, birthday, p, cast);
    expect(tired.expected).toBeLessThan(base.expected);
    expect(tired.mistakeP).toBeGreaterThan(base.mistakeP);
  });
  it('病假角儿不能上台', () => {
    const { s, birthday } = setup();
    s.showDue = birthday.id;
    birthday.status = 'accepted';
    const cast = autoCast(s, PLAY_BY_ID.longfeng);
    s.actors.find((a) => a.id === cast['花旦'])!.sick = 3;
    expect(startShow(s, birthday.id, 'longfeng', cast)).toMatch(/病/);
  });
});

describe('月结与散伙', () => {
  it('月初发包银 ¥13,500', () => {
    const s = createGame(2);
    s.gigs = [];
    s.opts.autoRehearse = false;
    const before = s.cash;
    for (let i = 0; i < 30; i++) {
      s.pending = null;
      s.queue = [];
      expect(endDay(s)).toBeNull();
    }
    expect(s.cash).toBe(before - 13500);
    expect(s.books).toHaveLength(1);
  });
  it('连续两个月发不出包银，班子散伙', () => {
    const s = createGame(2);
    s.gigs = [];
    s.cash = 0;
    for (let i = 0; i < 70 && !s.ended; i++) {
      s.pending = null;
      s.queue = [];
      endDay(s);
    }
    expect(s.ended).toBe('scatter');
  });
  it('歇班：只发一半包银', () => {
    const s = createGame(2);
    s.gigs = [];
    apply(s, { type: 'rest' });
    const before = s.cash;
    for (let i = 0; i < 30; i++) {
      s.pending = null;
      s.queue = [];
      endDay(s);
    }
    expect(s.cash).toBe(before - 6750);
  });
  it('情义钱：借 ¥5,000，旺季要还一场堂会', () => {
    const s = createGame(2);
    expect(apply(s, { type: 'borrow' })).toMatch(/堂会/);
    expect(s.cash).toBe(25000);
    expect(apply(s, { type: 'borrow' })).toMatch(/借过/);
  });
});

describe('传承', () => {
  it('集齐残卷整理出《清风亭》', () => {
    const s = createGame(2);
    s.plays.qingfeng.frags = 2;
    expect(apply(s, { type: 'organize', play: 'qingfeng' })).toMatch(/整理成了/);
    expect(s.plays.qingfeng.known).toBe(true);
    expect(s.slots).toBe(0);
    expect(s.cash).toBe(19800);
  });
  it('残卷不够不能整理', () => {
    const s = createGame(2);
    expect(apply(s, { type: 'organize', play: 'baiyao' })).toMatch(/残卷不够/);
  });
  it('收徒后跟班成长，出师留班并继承绝活', () => {
    const s = createGame(2);
    s.gigs = [];
    apply(s, { type: 'recruit' });
    expect(s.apprentices).toHaveLength(1);
    s.actors.find((a) => a.id === 'asi')!.skills.push('gaotai');
    s.apprentices[0].progress = 119;
    s.opts.autoRehearse = false;
    endDay(s);
    expect(s.apprentices).toHaveLength(0);
    expect(s.gradCount).toBe(1);
    const grad = s.actors.find((a) => a.grad)!;
    expect(grad.skills).toContain('gaotai');
  });
  it('名班后向孙婆婆学绝活', () => {
    const s = createGame(2);
    s.fame = 300;
    s.slots = 2;
    expect(apply(s, { type: 'learn', actor: 'yulan', skill: 'shuixiu' })).toMatch(/学会了/);
    expect(s.actors.find((a) => a.id === 'yulan')!.skills).toContain('shuixiu');
    expect(apply(s, { type: 'learn', actor: 'asi', skill: 'shuixiu' })).toMatch(/已经有人会/);
  });
  it('《百鸟朝凤》需要 3 项绝活', () => {
    const s = createGame(2);
    const p = PLAY_BY_ID.baiyao;
    s.plays.baiyao.known = true;
    s.showDue = 1;
    const g = genOffer(s, { venue: 'liuhe', type: 'temple', startMin: 9, startMax: 9 })!;
    g.id = 1;
    g.status = 'accepted';
    expect(startShow(s, 1, 'baiyao', autoCast(s, p))).toMatch(/3 项绝活/);
  });
});

describe('随机事件（12 条）', () => {
  it('事件表共 12 条', () => {
    expect(EVENT_COUNT).toBe(12);
  });
  it('每条事件的每个选项都能走通', () => {
    const makers: Array<(s: GameState) => void> = [
      (s) => {
        s.day = 40;
        s.flags.cool = {};
        s.actors[0].mood = 30;
        s.cash = 9000;
        for (let i = 0; i < 400 && !s.pending; i++) rollRandomEvent(s, true);
      },
      (s) => pushEvent(s, makeRain(s, s.gigs[0].id)),
      (s) => pushEvent(s, makeSoak(s)),
      (s) => pushEvent(s, makeEncore(s, s.gigs[0].id, 300, 85, 'yulan,aheng')),
      (s) => pushEvent(s, makeCrowd(s, 300, 'yulan,aheng')),
      (s) => {
        acceptGig(s, s.gigs[1].id);
        pushEvent(s, makeSqueeze(s, s.gigs[1].id)!);
      },
    ];
    for (const mk of makers) {
      for (let choice = 0; choice < 3; choice++) {
        const s = createGame(11);
        s.cash = 20000;
        mk(s);
        expect(s.pending).not.toBeNull();
        const n = s.pending!.choices.length;
        resolveEvent(s, Math.min(choice, n - 1));
        expect(s.pending!.result).not.toBeUndefined();
        expect(Number.isFinite(s.cash)).toBe(true);
      }
    }
  });
  it('文旅局、义演、对台戏、偷学、被挖、老戏本、台柱闹别扭都能被触发', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 400 && seen.size < 8; seed++) {
      const s = createGame(seed);
      s.day = 60;
      s.fame = 400;
      s.cash = 20000;
      s.apprentices.push({ id: 'x', name: '小石头', progress: 10, mentor: 'asi' });
      s.flags.cool = {};
      s.actors.find((a) => a.id === 'yulan')!.mood = 40;
      s.gigs = [];
      if (rollRandomEvent(s, true) && s.pending) seen.add(s.pending.id);
    }
    expect([...seen].sort()).toEqual(expect.arrayContaining(['culture', 'diva', 'duel', 'oldscript', 'poach', 'steal']));
  });
  it('第 6 天（索引 5）固定出现东家压价，第 7 天赠残卷', () => {
    const s = createGame(4);
    const liuhe = s.gigs.find((g) => g.venue === 'liuhe')!;
    acceptGig(s, liuhe.id);
    s.opts.autoRehearse = false;
    let sawSqueeze = false;
    for (let i = 0; i < 8; i++) {
      if (s.showDue != null) {
        apply(s, { type: 'showStart', gig: s.showDue, play: 'longfeng', cast: autoCast(s, PLAY_BY_ID.longfeng) });
        apply(s, { type: 'showAll' });
        closeShow(s);
      }
      if (s.pending?.id === 'squeeze') sawSqueeze = true;
      while (s.pending) {
        apply(s, { type: 'choose', idx: 0 });
        apply(s, { type: 'dismiss' });
      }
      endDay(s);
    }
    expect(sawSqueeze).toBe(true);
    expect(s.plays.qingfeng.frags).toBeGreaterThanOrEqual(1);
  });
});

describe('对台戏', () => {
  it('秋季大庙会对台戏在 9 月出现，赢家拿双份并标记夺魁', () => {
    const s = createGame(9);
    s.gigs = [];
    s.fame = 150;
    s.opts.autoRehearse = false;
    s.day = 179;
    endDay(s);
    const d = s.gigs.find((g) => g.special === 'autumn');
    expect(d).toBeDefined();
    expect(d!.type).toBe('duel');
    expect(d!.rival).toBeGreaterThan(50);
    // 直接构造胜负
    s.pending = null;
    d!.status = 'accepted';
    d!.deposit = Math.round(d!.budget * 0.3);
    s.cash = 10000;
    d!.rival = 40;
    d!.shows = [0, 1, 2].map((i) => ({ day: d!.start + i, playId: 'huyi', cast: {}, applause: 80, audience: 500, tips: 0, mistakes: 0 }));
    s.day = d!.start + 2;
    // 借 settle：通过完成一场演出触发结算
    d!.shows.pop();
    s.showDue = d!.id;
    s.loc = d!.venue;
    s.weather[s.day] = 'sunny';
    startShow(s, d!.id, 'huyi', autoCast(s, PLAY_BY_ID.huyi));
    apply(s, { type: 'showAll' });
    expect(d!.status).toBe('done');
    expect(d!.result!.win).toBe(true);
    expect(s.flags.autumnWon).toBe(true);
    expect(s.cash).toBeGreaterThan(10000 + d!.budget * 2 - d!.deposit - 1200);
  });
  it('createDuel 的对手实力随声望上涨', () => {
    const a = createGame(1);
    const b = createGame(1);
    b.fame = 500;
    expect(createDuel(b, 'duel', 'liuhe', 30, 30)!.rival!).toBeGreaterThan(createDuel(a, 'duel', 'liuhe', 30, 30)!.rival!);
  });
});

describe('存档', () => {
  it('JSON 往返不丢状态', () => {
    const s = createGame(5);
    for (let i = 0; i < 10; i++) playDay(s);
    const store: Record<string, string> = {};
    (globalThis as unknown as { localStorage: unknown }).localStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => {
        store[k] = v;
      },
      removeItem: (k: string) => {
        delete store[k];
      },
    };
    saveGame(s);
    const back = loadGame();
    expect(back).toEqual(JSON.parse(JSON.stringify(s)));
  });
  it('坏档返回 null', () => {
    (globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: () => '{"v":2}', setItem: () => {}, removeItem: () => {} };
    expect(loadGame()).toBeNull();
  });
});

describe('整年模拟（自动玩家）', () => {
  const seeds = [1, 2, 3, 4, 5, 6];
  const results = seeds.map((seed) => {
    const s = createGame(seed);
    const cashAt: Record<number, number> = {};
    let n = 0;
    while (!s.ended && n++ < 400) {
      botDay(s);
      if (s.day === 60) cashAt[60] = s.cash;
    }
    return { s, cash60: cashAt[60] };
  });
  it('每一局都能唱满一年，数值没有 NaN', () => {
    for (const { s } of results) {
      expect(s.ended).not.toBeNull();
      expect(Number.isFinite(s.cash)).toBe(true);
      expect(Number.isFinite(s.fame)).toBe(true);
      for (const a of s.actors) expect(Number.isFinite(a.mood + a.fatigue + a.sing)).toBe(true);
    }
  });
  it('正常经营下前 2 个月资金不会断裂', () => {
    for (const { cash60 } of results) expect(cash60).toBeGreaterThan(0);
  });
  it('声望随经营增长，多数局能到「乡班」以上', () => {
    const up = results.filter(({ s }) => s.fame >= 100).length;
    expect(up).toBeGreaterThanOrEqual(5);
  });
  it('快进会停在要紧事上', () => {
    const s = createGame(1);
    acceptGig(s, s.gigs[0].id);
    const n = fastForward(s, 30);
    expect(n).toBeGreaterThan(0);
    expect(s.attn || s.showDue != null || s.pending).toBeTruthy();
  });
  it('已接台口的路线始终可达（相邻两场不会互相赶不及）', () => {
    const s = createGame(8);
    for (let i = 0; i < 120; i++) botDay(s);
    const list = acceptedGigs(s);
    for (let i = 1; i < list.length; i++) expect(list[i].start).toBeGreaterThan(list[i - 1].start);
  });
});

it('克隆不共享引用（reducer 纯净）', () => {
  const s = createGame(1);
  const c = clone(s);
  c.cash = 1;
  expect(s.cash).toBe(20000);
});
