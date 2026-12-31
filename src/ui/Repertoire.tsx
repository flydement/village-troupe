import { GIG_TYPES, PLAYS, matchScore } from '../engine/data';
import type { GigType } from '../engine/types';
import { useGame } from './context';
import { stars, tone } from './format';

const TYPES: GigType[] = ['temple', 'birthday', 'ancestral', 'shop', 'duel', 'theatre'];

export function Repertoire() {
  const { s, dispatch } = useGame();
  return (
    <div className="plays">
      <section className="card">
        <h2>剧目</h2>
        <p className="muted">
          今天还有 <b>{s.slots}</b> 个排练时段（上午、下午）。排练能提高熟练度，熟练度低容易出错；放着不排会慢慢荒。路上排小段只有一半功效。
        </p>
        <p className="muted small">下面的色块是这出戏在各类台口的合口味程度：绿色合适，红色会被喝倒彩。</p>
      </section>
      <div className="playgrid">
        {PLAYS.map((p) => {
          const st = s.plays[p.id];
          return (
            <article key={p.id} className={`card play ${st.known ? '' : 'locked'}`}>
              <h3>
                《{p.name}》 <small>{p.kind}</small>
              </h3>
              <p className="muted small">
                {p.roles.join(' + ')} · {p.minutes} 分钟 · 难度 <span className="stars">{stars(p.diff)}</span> · 打赏{p.tip >= 2 ? '极高' : p.tip >= 1.5 ? '高' : p.tip >= 1 ? '中' : '低'}
              </p>
              <div className="chips">
                {p.tags.map((t) => (
                  <span key={t} className="chip">
                    {t}
                  </span>
                ))}
              </div>
              <div className="matchrow">
                {TYPES.map((t) => {
                  const m = matchScore(t, p);
                  return (
                    <span key={t} className={`m ${tone(m)}`} title={`${GIG_TYPES[t].name}：合口味 ${m}`}>
                      {GIG_TYPES[t].name}
                    </span>
                  );
                })}
              </div>
              <p className="note">{p.note}</p>
              {st.known ? (
                <>
                  <div className="stat-bar">
                    <span>熟练度</span>
                    <div className="bar">
                      <i style={{ width: `${st.prof}%` }} />
                    </div>
                    <b>{st.prof}</b>
                  </div>
                  <div className="btns">
                    <button className="btn" disabled={s.slots <= 0 || st.prof >= 100} onClick={() => dispatch({ type: 'rehearse', play: p.id })}>
                      排练一个时段
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p>
                    残卷 <b>{st.frags}</b> / {p.need}
                  </p>
                  <div className="btns">
                    <button className="btn primary" disabled={st.frags < p.need || s.slots < 2 || s.cash < 200} onClick={() => dispatch({ type: 'organize', play: p.id })}>
                      整理成戏（2 时段 · ¥200）
                    </button>
                  </div>
                  {p.id === 'baiyao' && <p className="muted small">另需班里有 3 项绝活。</p>}
                </>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
