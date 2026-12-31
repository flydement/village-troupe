import { PLAYS, TOTAL_DAYS, levelOf } from './data';
import { log } from './state';
import type { S } from './state';
import type { Ending } from './types';

export interface RankItem {
  label: string;
  value: number;
  max: number;
  text: string;
}

export function legacyScore(s: S): number {
  const plays = PLAYS.filter((p) => s.plays[p.id].known).length;
  const skills = s.actors.reduce((t, a) => t + a.skills.length, 0);
  return plays * 8 + skills * 14 + s.gradCount * 24 + s.apprentices.length * 4;
}

export function rankItems(s: S): RankItem[] {
  const plays = PLAYS.filter((p) => s.plays[p.id].known).length;
  const skills = s.actors.reduce((t, a) => t + a.skills.length, 0);
  const avgMood = s.actors.length ? s.actors.reduce((t, a) => t + a.mood, 0) / s.actors.length : 0;
  return [
    { label: '声望', value: Math.min(200, s.fame / 3), max: 200, text: `${s.fame}` },
    { label: '演出场次', value: Math.min(100, s.stats.shows * 1.6), max: 100, text: `${s.stats.shows} 场` },
    { label: '观众人数', value: Math.min(100, s.stats.audience / 120), max: 100, text: `${s.stats.audience.toLocaleString('zh-CN')} 人` },
    { label: '剧目数量', value: plays * 8, max: 64, text: `${plays} 出` },
    { label: '技艺传承', value: Math.min(100, skills * 14 + s.gradCount * 24 + s.apprentices.length * 4), max: 100, text: `${skills} 绝活 · ${s.gradCount} 出师` },
    { label: '班底稳定', value: Math.round((avgMood + s.morale) / 2), max: 100, text: `士气 ${Math.round(s.morale)}` },
  ];
}

export const rankTotal = (s: S): number => Math.round(rankItems(s).reduce((t, i) => t + i.value, 0));

export function computeEnding(s: S): Ending {
  const lv = levelOf(s.fame).n;
  const share = s.stats.starShows ? s.stats.starLead / s.stats.starShows : 0;
  if (s.fame >= 600 && lv >= 4) return 'capital';
  if (legacyScore(s) >= 150 && s.fame >= 200) return 'heritage';
  if (share >= 0.9 && s.fame >= 250 && s.stats.shows >= 15) return 'solo';
  if (s.fame >= 300 && s.flags.autumnWon) return 'famous';
  if (s.fame >= 100) return 'village';
  if (s.cash < 0) return 'scatter';
  return 'grass';
}

export function checkEnding(s: S): void {
  if (s.ended) return;
  if (s.unpaid >= 2) {
    s.ended = 'scatter';
    log(s, '连续两个月发不出包银，班子散了');
    return;
  }
  if (s.day > 60 && s.fame <= 0 && s.peakFame >= 40) {
    s.ended = 'scatter';
    log(s, '声望清零，再没有东家请春和班');
    return;
  }
  if (s.day >= TOTAL_DAYS) {
    s.ended = computeEnding(s);
    log(s, '一年唱完了。');
  }
}
