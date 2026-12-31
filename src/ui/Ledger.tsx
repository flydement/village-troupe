import { levelOf } from '../engine/data';
import { rankItems, rankTotal } from '../engine/ending';
import { dateText } from '../engine/calendar';
import { useGame } from './context';
import { yen } from './format';

export function Ledger({ onNew }: { onNew: () => void }) {
  const { s, dispatch } = useGame();
  const items = rankItems(s);
  const wages = s.actors.reduce((t, a) => t + a.wage, 0);
  return (
    <div className="ledger">
      <section className="card">
        <h2>账本</h2>
        <div className="grid4">
          <div>
            <small>资金</small>
            <b className="money">{yen(s.cash)}</b>
          </div>
          <div>
            <small>下月包银</small>
            <b>{yen(s.rest ? wages / 2 : wages)}</b>
          </div>
          <div>
            <small>本月收入</small>
            <b className="ok">{yen(s.month.income)}</b>
          </div>
          <div>
            <small>本月支出</small>
            <b className="bad">{yen(s.month.expense)}</b>
          </div>
        </div>
        {s.unpaid > 0 && <p className="bad">⚠️ 上月包银没发齐！再有一个月发不出，班子就散了。</p>}
        <div className="btns">
          <button className="btn" disabled={s.flags.borrowed} onClick={() => dispatch({ type: 'borrow' })} title="向老东家借 ¥5,000，下个旺季（正月或八月）要免费去唱一场堂会">
            {s.flags.borrowed ? (s.flags.borrowedOwed ? '情义钱已借（待还堂会）' : '情义钱已还清') : '向老东家借情义钱 ¥5,000'}
          </button>
        </div>
      </section>

      <section className="card">
        <h2>梨园榜</h2>
        <p className="muted small">年底按这六项给春和班排名。当前总评：<b>{rankTotal(s)}</b> · {levelOf(s.fame).name}</p>
        {items.map((i) => (
          <div key={i.label} className="stat-bar wide">
            <span>{i.label}</span>
            <div className="bar">
              <i style={{ width: `${Math.min(100, (i.value / i.max) * 100)}%` }} />
            </div>
            <b>{i.text}</b>
          </div>
        ))}
        <p className="muted small">主线目标：一年内做成「名班」（声望 300），并在秋季大庙会的对台戏里夺魁。</p>
      </section>

      <section className="card">
        <h2>月度收支</h2>
        <table className="tbl">
          <thead>
            <tr>
              <th>月</th>
              <th>收入</th>
              <th>支出</th>
              <th>净额</th>
              <th>台口</th>
              <th>声望</th>
            </tr>
          </thead>
          <tbody>
            {[...s.books].reverse().map((b, i) => (
              <tr key={i}>
                <td>{b.name}</td>
                <td>{yen(b.income)}</td>
                <td>{yen(b.expense)}</td>
                <td className={b.income - b.expense >= 0 ? 'ok' : 'bad'}>{yen(b.income - b.expense)}</td>
                <td>{b.gigs}</td>
                <td>{b.fame}</td>
              </tr>
            ))}
            {s.books.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">
                  还没有结过月。
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2>流水</h2>
        <ul className="rows">
          {s.ledger.slice(0, 40).map((r, i) => (
            <li key={i}>
              <span className="muted">{dateText(r.day)}</span> {r.label}
              <b className={r.amount >= 0 ? 'ok' : 'bad'}>{r.amount >= 0 ? '+' : ''}{yen(r.amount)}</b>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>戏班日志</h2>
        <ul className="rows log">
          {s.log.slice(0, 40).map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
        <div className="btns">
          <button className="btn ghost" onClick={onNew}>
            返回开始页
          </button>
        </div>
      </section>
    </div>
  );
}
