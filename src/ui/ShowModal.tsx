import { useEffect, useMemo, useState } from 'react';
import { GIG_TYPES, PLAYS, PLAY_BY_ID, VENUE_BY_ID, matchScore } from '../engine/data';
import { ACT_NAMES, autoCast, benchActor, castIsValid, evalShow } from '../engine/show';
import { actorById, canAppear, gigById } from '../engine/state';
import type { Actor, Role } from '../engine/types';
import { useGame } from './context';
import { Portrait } from './Portrait';
import { stars, tone, yen } from './format';
import { play } from './sound';

function Setup() {
  const { s, dispatch, toast } = useGame();
  const g = gigById(s, s.showDue!)!;
  const known = PLAYS.filter((p) => s.plays[p.id].known);
  const best = useMemo(() => {
    let id = known[0].id;
    let bs = -1;
    for (const p of known) {
      if (castIsValid(s, p, autoCast(s, p))) continue;
      const sc = matchScore(g.type, p, g.wants) * 1.2 + s.plays[p.id].prof;
      if (sc > bs) {
        bs = sc;
        id = p.id;
      }
    }
    return id;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.id, s.day]);
  const [playId, setPlayId] = useState(best);
  const p = PLAY_BY_ID[playId];
  const [cast, setCast] = useState<Record<string, string>>(() => autoCast(s, PLAY_BY_ID[best]));
  const pick = (id: string) => {
    setPlayId(id);
    setCast(autoCast(s, PLAY_BY_ID[id]));
  };
  const bad = castIsValid(s, p, cast);
  const ev = evalShow(s, g, p, cast);
  const lo = Math.max(0, Math.round(ev.expected - 7));
  const hi = Math.min(100, Math.round(ev.expected + 7));
  const v = VENUE_BY_ID[g.venue];
  const dayNo = s.day - g.start + 1;
  return (
    <div className="modal-bg">
      <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="show-title">
        <h2 id="show-title">
          {v.name}
          {GIG_TYPES[g.type].name} · 第 {dayNo} / {g.days + (g.extraDays ?? 0)} 天晚场
        </h2>
        <p className="muted">
          东家{g.host}爱看：{[...new Set([...GIG_TYPES[g.type].likes, ...g.wants])].join('、')}；忌：{GIG_TYPES[g.type].dislikes.join('、') || '无'}。观众约 {g.audience} 人。
          {g.rival ? ` 对手同乐班实力约 ${g.rival}。` : ''}
        </p>
        <div className="showsetup">
          <div className="pickplays">
            {known.map((k) => {
              const m = matchScore(g.type, k, g.wants);
              const invalid = castIsValid(s, k, autoCast(s, k));
              return (
                <button key={k.id} className={`playpick ${playId === k.id ? 'on' : ''}`} onClick={() => pick(k.id)} aria-pressed={playId === k.id}>
                  <b>《{k.name}》</b>
                  <span className={`m ${tone(m)}`}>合口味 {m}</span>
                  <small>
                    熟练 {s.plays[k.id].prof} · {k.minutes} 分钟 · {stars(k.diff)}
                  </small>
                  {invalid && <small className="bad">{invalid}</small>}
                </button>
              );
            })}
          </div>
          <div className="castbox">
            <h3>定角</h3>
            {p.roles.map((r) => {
              const cur = actorById(s, cast[r]);
              const options = [...s.actors].sort((a, b) => Number(b.role === r) - Number(a.role === r));
              return (
                <label key={r} className="castrow">
                  <span className="role">{r}</span>
                  {cur && <Portrait role={cur.role} size={36} mood={cur.mood} name={cur.name} />}
                  <select value={cast[r] ?? ''} onChange={(e) => setCast({ ...cast, [r]: e.target.value })}>
                    <option value="">（空缺）</option>
                    {options.map((a: Actor) => (
                      <option key={a.id} value={a.id} disabled={!canAppear(a)}>
                        {a.name}（{a.role}）{a.sick > 0 ? ' 病假' : a.strike ? ' 罢演' : a.role !== (r as Role) && a.alt !== r ? ' 跨行×0.6' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
            <div className="evalbox">
              <div className="stat-bar">
                <span>名角号召</span>
                <div className="bar">
                  <i style={{ width: `${ev.call}%` }} />
                </div>
                <b>{Math.round(ev.call)}</b>
              </div>
              <div className="stat-bar">
                <span>戏码匹配</span>
                <div className="bar">
                  <i style={{ width: `${ev.match}%` }} />
                </div>
                <b>{ev.match}</b>
              </div>
              <div className="stat-bar">
                <span>临场发挥</span>
                <div className="bar">
                  <i style={{ width: `${ev.perf}%` }} />
                </div>
                <b>{Math.round(ev.perf)}</b>
              </div>
              <p>
                预计掌声 <b className={tone(ev.expected)}>
                  {lo}–{hi}
                </b>
                ，每幕失误 <b>{Math.round(ev.mistakeP * 100)}%</b>
              </p>
              {bad && <p className="bad">⛔ {bad}</p>}
            </div>
          </div>
        </div>
        <div className="btns">
          <button
            className="btn primary"
            disabled={!!bad}
            onClick={() => {
              dispatch({ type: 'showStart', gig: g.id, play: playId, cast });
              play('gong');
            }}
          >
            开锣 🥁
          </button>
          <button
            className="btn"
            onClick={() => {
              const id = best;
              dispatch({ type: 'showStart', gig: g.id, play: id, cast: autoCast(s, PLAY_BY_ID[id]) });
              dispatch({ type: 'showAll' });
              toast('班里自己排了戏');
            }}
          >
            班里看着办（自动演完）
          </button>
        </div>
      </div>
    </div>
  );
}

const BUBBLES_GOOD = ['好！', '👏', '再来！', '🌟', '喝彩！'];
const BUBBLES_BAD = ['嘘——', '🍅', '下去吧', '倒彩！'];

function Stage() {
  const { s, dispatch } = useGame();
  const sess = s.showing!;
  const g = gigById(s, sess.gigId)!;
  const p = PLAY_BY_ID[sess.playId];
  const last = sess.acts[sess.acts.length - 1];
  const actorsOn = p.roles.map((r) => actorById(s, sess.cast[r])).filter((a): a is Actor => !!a);
  const bench = sess.awaitRescue ? benchActor(s) : null;
  const total = sess.done ? Math.round(sess.acts.reduce((a, b) => a + b.applause, 0) / sess.acts.length) : null;
  useEffect(() => {
    if (!last) return;
    play(last.mistake && sess.awaitRescue ? 'boo' : last.applause >= 60 ? 'cheer' : last.applause < 45 ? 'boo' : 'click');
  }, [sess.acts.length, sess.awaitRescue]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (sess.done) play('drum');
  }, [sess.done]);
  const mood = last ? last.applause : 60;
  const bubbles = mood >= 60 ? BUBBLES_GOOD : BUBBLES_BAD;
  return (
    <div className="modal-bg">
      <div className="modal wide stagebox" role="dialog" aria-modal="true" aria-labelledby="stage-title">
        <h2 id="stage-title">
          《{p.name}》 · {VENUE_BY_ID[g.venue].name}
          {GIG_TYPES[g.type].name}
        </h2>
        <div className={`stage ${mood >= 75 ? 'hot' : mood < 45 ? 'cold' : ''}`}>
          <div className="lanterns" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <i key={i} style={{ animationDelay: `${i * 0.4}s` }} />
            ))}
          </div>
          <div className="curtain l" aria-hidden="true" />
          <div className="curtain r" aria-hidden="true" />
          <div className="actors-on">
            {actorsOn.map((a, i) => (
              <div key={a.id} className={`on ${sess.awaitRescue ? 'freeze' : ''}`} style={{ animationDelay: `${i * 0.25}s` }}>
                <Portrait role={a.role} size={74} mood={sess.awaitRescue ? 20 : 70} name={a.name} />
                <small>{a.name}</small>
              </div>
            ))}
          </div>
          <div className="crowd" aria-hidden="true">
            {Array.from({ length: 18 }).map((_, i) => (
              <span key={i} style={{ height: 18 + ((i * 7) % 11) }} />
            ))}
            {sess.acts.length > 0 &&
              bubbles.map((b, i) => (
                <em key={`${sess.acts.length}-${i}`} className="bubble" style={{ left: `${10 + i * 18}%`, animationDelay: `${i * 0.18}s` }}>
                  {b}
                </em>
              ))}
          </div>
        </div>
        <div className="acts">
          {[0, 1, 2].map((i) => {
            const a = sess.acts[i];
            return (
              <div key={i} className={`act ${a ? (a.mistake ? 'mis' : tone(a.applause)) : 'wait'}`}>
                <b>{ACT_NAMES[i]}</b>
                {a ? (
                  <>
                    <span className="n">{Math.round(a.applause)}</span>
                    <small>{a.line}</small>
                    {a.mistake && !a.rescued && <small className="bad">失误！</small>}
                  </>
                ) : (
                  <small>……</small>
                )}
              </div>
            );
          })}
        </div>
        {sess.awaitRescue && (
          <div className="rescue">
            <p>
              <b>台上出了岔子！</b> 观众在看，怎么救场？
            </p>
            <div className="btns">
              <button className="btn primary" onClick={() => dispatch({ type: 'showRescue', choice: 'bench' })} disabled={!bench}>
                {bench ? `${bench.name}顶上去（成功 ${Math.round((0.5 + bench.stage / 200) * 100)}%）${bench.role === '丑角' ? ' 现挂有彩' : ''}` : '没人可顶'}
              </button>
              <button className="btn" onClick={() => dispatch({ type: 'showRescue', choice: 'gong' })}>
                乐师急锣密鼓（成功 60%）
              </button>
              <button className="btn" onClick={() => dispatch({ type: 'showRescue', choice: 'push' })}>
                硬着头皮唱（成功 {Math.round((0.35 + s.plays[sess.playId].prof / 200) * 100)}%）
              </button>
            </div>
          </div>
        )}
        {!sess.awaitRescue && !sess.done && (
          <div className="btns">
            <button className="btn primary" onClick={() => dispatch({ type: 'showAct' })}>
              {sess.acts.length === 0 ? '开场 ▶' : sess.acts.length === 1 ? '正戏 ▶' : '收尾 ▶'}
            </button>
            <button className="btn ghost" onClick={() => dispatch({ type: 'showAll' })}>
              一气唱完
            </button>
          </div>
        )}
        {sess.done && (
          <div className="result">
            <h3>
              收场 · 掌声 <span className={tone(total ?? 0)}>{total}</span>
            </h3>
            <p>
              观众 {sess.audience} 人，打赏 {yen(sess.tips)}（扣去角儿、乐师、杂工分成，班里落 {yen(sess.tips * 0.6)}）。
            </p>
            <button className="btn primary" onClick={() => dispatch({ type: 'showClose' })}>
              收台
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ShowModal() {
  const { s } = useGame();
  if (s.ended) return null;
  if (s.showing) return <Stage />;
  if (s.showDue != null && !s.pending) return <Setup />;
  return null;
}
