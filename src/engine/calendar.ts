import { rnd } from './rng';
import type { Weather } from './types';

export const MONTH_NAMES = ['三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '腊月', '正月', '二月'];
export const REAL_MONTHS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2];

export function dateOf(day: number) {
  const mi = Math.min(11, Math.floor(day / 30));
  return { mi, month: REAL_MONTHS[mi], dom: (day % 30) + 1, name: MONTH_NAMES[mi] };
}
export const dateText = (day: number): string => {
  const d = dateOf(day);
  return `${d.name}${d.dom}日`;
};
export const isMonthStart = (day: number): boolean => day % 30 === 0;
export const isMarketDay = (day: number): boolean => day % 30 === 14;
/** 旺季：正月二月、八月到十月 */
export const isPeak = (month: number): boolean => month === 1 || month === 2 || month === 8 || month === 9 || month === 10;

export const WEATHER_NAME: Record<Weather, string> = { sunny: '晴', cloudy: '阴', rain: '雨', storm: '暴雨', snow: '雪' };
export const WEATHER_ICON: Record<Weather, string> = { sunny: '☀️', cloudy: '☁️', rain: '🌧️', storm: '⛈️', snow: '❄️' };

const RAIN: Record<number, number> = { 1: 0.12, 2: 0.2, 3: 0.25, 4: 0.3, 5: 0.3, 6: 0.38, 7: 0.3, 8: 0.25, 9: 0.2, 10: 0.15, 11: 0.12, 12: 0.1 };
export function rollWeather(s: { rng: number }, day: number): Weather {
  const m = dateOf(day).month;
  const winter = m === 12 || m === 1 || m === 2;
  const r = rnd(s);
  const p = RAIN[m] ?? 0.2;
  if (r < p) {
    if (winter && rnd(s) < 0.6) return 'snow';
    return rnd(s) < 0.22 ? 'storm' : 'rain';
  }
  return rnd(s) < 0.35 ? 'cloudy' : 'sunny';
}
export const isWet = (w: Weather): boolean => w === 'rain' || w === 'storm' || w === 'snow';
