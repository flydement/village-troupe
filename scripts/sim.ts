import { createGame } from '../src/engine/day';
import { botDay } from '../src/engine/bot';
import { dateText } from '../src/engine/calendar';

const seeds = process.argv.slice(2).map(Number);
for (const seed of seeds.length ? seeds : [1, 2, 3]) {
  const s = createGame(seed);
  const rows: string[] = [];
  let n = 0;
  while (!s.ended && n++ < 400) {
    const before = s.day;
    botDay(s);
    if (s.day % 30 === 0 && s.day !== before) rows.push(`${dateText(s.day).padEnd(5)} 现金${String(s.cash).padStart(7)} 声望${String(s.fame).padStart(4)} 场次${String(s.stats.shows).padStart(3)} 均掌声${s.stats.shows ? Math.round(s.stats.applauseSum / s.stats.shows) : 0}`);
  }
  console.log(`--- seed ${seed}：结局 ${s.ended}，现金 ${s.cash}，声望 ${s.fame}，场次 ${s.stats.shows}，好评 ${s.stats.hits}，砸场 ${s.stats.flops}，已会戏 ${Object.values(s.plays).filter((p) => p.known).length}`);
  console.log(rows.join('\n'));
}
