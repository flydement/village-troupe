import { ENDINGS, levelOf } from '../engine/data';
import { rankItems, rankTotal } from '../engine/ending';
import { useGame } from './context';
import { yen } from './format';

export function EventModal() {
  const { s, dispatch } = useGame();
  const p = s.pending;
  if (!p || s.showing) return null;
  return (
    <div className="modal-bg">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ev-title">
        <h2 id="ev-title">{p.title}</h2>
        <p className="ev-text">{p.text}</p>
        {p.result == null ? (
          <div className="choices">
            {p.choices.map((c, i) => (
              <button key={i} className="btn choice" disabled={!!c.disabled} onClick={() => dispatch({ type: 'choose', idx: i })}>
                <b>{c.label}</b>
                {(c.hint || c.disabled) && <small>{c.disabled ?? c.hint}</small>}
              </button>
            ))}
          </div>
        ) : (
          <>
            <p className="ev-result">{p.result || '就这样吧。'}</p>
            <button className="btn primary" onClick={() => dispatch({ type: 'dismiss' })}>
              好
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function EndingModal({ onNew }: { onNew: () => void }) {
  const { s } = useGame();
  if (!s.ended) return null;
  const e = ENDINGS[s.ended];
  const items = rankItems(s);
  return (
    <div className="modal-bg">
      <div className="modal ending" role="dialog" aria-modal="true" aria-labelledby="end-title">
        <p className="muted">春和班 · 第 {Math.min(360, s.day + 1)} 天</p>
        <h1 id="end-title">{e.title}</h1>
        <p className="ev-text">{e.text}</p>
        <div className="grid4">
          <div>
            <small>声望</small>
            <b>
              {s.fame} · {levelOf(s.fame).name}
            </b>
          </div>
          <div>
            <small>资金</small>
            <b>{yen(s.cash)}</b>
          </div>
          <div>
            <small>演出</small>
            <b>{s.stats.shows} 场</b>
          </div>
          <div>
            <small>梨园榜总评</small>
            <b>{rankTotal(s)}</b>
          </div>
        </div>
        {items.map((i) => (
          <div key={i.label} className="stat-bar wide">
            <span>{i.label}</span>
            <div className="bar">
              <i style={{ width: `${Math.min(100, (i.value / i.max) * 100)}%` }} />
            </div>
            <b>{i.text}</b>
          </div>
        ))}
        <button className="btn primary" onClick={onNew}>
          再唱一年
        </button>
      </div>
    </div>
  );
}
