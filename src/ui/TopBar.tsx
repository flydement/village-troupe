import { LEVELS, TRUCKS, VENUE_BY_ID, levelOf } from '../engine/data';
import { WEATHER_ICON, WEATHER_NAME, dateOf } from '../engine/calendar';
import { acceptedGigs, gigEnd } from '../engine/state';
import type { GameState } from '../engine/types';
import { useGame } from './context';
import { yen } from './format';

export function whereText(s: GameState): string {
  if (s.trip) return `路上 → ${s.trip.to === 'home' ? '县城' : VENUE_BY_ID[s.trip.to].name}（还要 ${s.trip.left} 天）`;
  if (s.loc === 'home') return '县城驻地';
  return `在${VENUE_BY_ID[s.loc]?.name ?? s.loc}`;
}

export function hint(s: GameState): string {
  if (s.showDue != null) return '今天开演：选一出合东家口味的戏，定好角儿，再开锣。';
  if (s.pending) return '有事等你拿主意。';
  const acc = acceptedGigs(s);
  const open = s.gigs.filter((g) => g.status === 'open');
  if (s.flags.resident > s.day) return `戏班在景区驻场，${s.flags.resident - s.day} 天后领酬金。`;
  if (acc.length === 0 && open.length > 0 && !s.rest) return '请柬来了：到「台口」页接单（先收 30% 订金），也可以还价。';
  const next = acc.find((g) => gigEnd(g) >= s.day);
  if (next) {
    const left = next.start - s.day;
    if (left > 0 && left <= 5) return `${VENUE_BY_ID[next.venue].name}的台口还有 ${left} 天开演，抓紧去「剧目」页排练。`;
  }
  if (s.day % 30 === 14) return '今天是十五，县里赶集，去「集市」看看行头、药材和残卷。';
  const wages = s.actors.reduce((a, b) => a + b.wage, 0);
  if (s.day % 30 >= 20 && s.cash < wages && !s.rest) return `月初要发包银 ${yen(wages)}，现在只有 ${yen(s.cash)}：多接台口、歇班减半，或向老东家借情义钱。`;
  if (s.slots > 0 && s.trip == null && s.loc === 'home') return '空闲时段可以排练；不想操心就点「过一天」或「快进」。';
  return '点「过一天」，或「快进」到下一件要紧事。';
}

export function TopBar({ speed, setSpeed, onNew }: { speed: number; setSpeed: (n: number) => void; onNew: () => void }) {
  const { s, dispatch } = useGame();
  const d = dateOf(s.day);
  const lv = levelOf(s.fame);
  const nextLv = LEVELS.find((l) => l.min > s.fame);
  const pct = nextLv ? ((s.fame - lv.min) / (nextLv.min - lv.min)) * 100 : 100;
  const blocked = s.pending != null || s.showDue != null || s.showing != null;
  return (
    <header className="topbar">
      <div className="brand" title="乡间戏班">
        <span className="seal">春和班</span>
      </div>
      <div className="stat date">
        <b>
          {d.name}
          {d.dom}日
        </b>
        <small>
          第 {s.day + 1} / 360 天 · {WEATHER_ICON[s.weather[s.day]]}
          {WEATHER_NAME[s.weather[s.day]]}
        </small>
        <small className="forecast" title="未来三天天气">
          {[1, 2, 3].map((i) => (
            <span key={i}>{WEATHER_ICON[s.weather[s.day + i] ?? 'sunny']}</span>
          ))}
        </small>
      </div>
      <div className={`stat ${s.cash < 0 ? 'neg' : ''}`}>
        <b>{yen(s.cash)}</b>
        <small>资金 · {whereText(s)}</small>
      </div>
      <div className="stat fame" title={nextLv ? `距「${nextLv.name}」还差 ${nextLv.min - s.fame} 声望` : '已是最高等级'}>
        <b>
          声望 {s.fame} <em>{lv.name}</em>
        </b>
        <div className="bar">
          <i style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="stat small">
        <b>士气 {Math.round(s.morale)}</b>
        <small>
          {TRUCKS[s.truck.kind].name} {Math.round(s.truck.cond)}
        </small>
      </div>
      <div className="stat small">
        <b>时段 {s.slots}/2</b>
        <small>{s.rest ? '歇班中' : '上午·下午'}</small>
      </div>
      <div className="controls">
        <button className="btn primary" disabled={blocked || s.ended != null} onClick={() => dispatch({ type: 'endDay' })} title="睡一觉，进入明天">
          过一天
        </button>
        <button className="btn" disabled={blocked || s.ended != null} onClick={() => dispatch({ type: 'fast' })} title="一直过到下一件要紧事">
          快进 ⏭
        </button>
        <div className="speed" role="group" aria-label="自动时间">
          {[0, 1, 2, 4].map((n) => (
            <button key={n} className={`btn tiny ${speed === n ? 'on' : ''}`} onClick={() => setSpeed(n)} title={n === 0 ? '暂停自动' : `${n}x 自动前进（遇事自动暂停）`}>
              {n === 0 ? '⏸' : `${n}x`}
            </button>
          ))}
        </div>
        <button className="btn tiny" onClick={() => dispatch({ type: 'sound' })} title="声音开关" aria-pressed={s.opts.sound}>
          {s.opts.sound ? '🔔' : '🔕'}
        </button>
        <button className="btn tiny" onClick={onNew} title="回到开始页">
          ☰
        </button>
      </div>
    </header>
  );
}
