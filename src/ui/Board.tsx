import { useState } from 'react';
import { GIG_TYPES, HOME, VENUES, VENUE_BY_ID, kmBetween, levelOf } from '../engine/data';
import { dateText } from '../engine/calendar';
import { canFit } from '../engine/gigs';
import { acceptedGigs, gigEnd, legCost, tdays } from '../engine/state';
import type { Gig, GameState } from '../engine/types';
import { useGame } from './context';
import { yen } from './format';

const TYPE_COLOR: Record<string, string> = { temple: '#c0392b', birthday: '#d9a441', ancestral: '#5b3a24', shop: '#2e7d6b', duel: '#7a1f6e', theatre: '#2f5d8c' };

function MapView({ s, sel, setSel }: { s: GameState; sel: string | null; setSel: (v: string | null) => void }) {
  const acc = acceptedGigs(s);
  const route = [HOME, ...acc.map((g) => VENUE_BY_ID[g.venue])];
  const open = s.gigs.filter((g) => g.status === 'open');
  let truck = { x: HOME.x, y: HOME.y };
  if (s.trip) {
    const a = s.trip.from === 'home' ? HOME : VENUE_BY_ID[s.trip.from];
    const b = s.trip.to === 'home' ? HOME : VENUE_BY_ID[s.trip.to];
    truck = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  } else if (s.loc !== 'home') truck = VENUE_BY_ID[s.loc];
  const tier = levelOf(s.fame).n;
  return (
    <svg className="map" viewBox="0 0 100 100" role="img" aria-label="巡演地图：本县、邻县与州府">
      <defs>
        <pattern id="hatch" width="2" height="2" patternUnits="userSpaceOnUse">
          <path d="M0 2L2 0" stroke="#c9a96a" strokeWidth=".15" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="100" height="100" fill="#efdcae" />
      <rect x="0" y="0" width="100" height="100" fill="url(#hatch)" opacity=".5" />
      <path d="M0 40 Q30 30 38 46 T60 70 T100 66" stroke="#8fb5c4" strokeWidth="2.6" fill="none" opacity=".7" />
      <text x="4" y="38" className="map-note">清溪</text>
      <ellipse cx="50" cy="50" rx="30" ry="28" fill="none" stroke="#b88a46" strokeWidth=".4" strokeDasharray="1.5 1.5" />
      <text x="23" y="26" className="map-note">本县</text>
      <text x="70" y="14" className="map-note">邻县 / 州府</text>
      {VENUES.map((v) => (
        <path key={`r${v.id}`} d={`M${HOME.x} ${HOME.y} Q${(HOME.x + v.x) / 2 + 3} ${(HOME.y + v.y) / 2 - 3} ${v.x} ${v.y}`} stroke="#b88a46" strokeWidth={v.tier === 1 ? 0.5 : 0.3} fill="none" strokeDasharray={v.tier === 1 ? '' : '1 1'} opacity={v.tier <= tier ? 0.8 : 0.3} />
      ))}
      {route.length > 1 && <polyline points={route.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#c0392b" strokeWidth=".9" strokeDasharray="1.6 1" />}
      {VENUES.map((v) => {
        const locked = v.tier > tier;
        const offers = open.filter((g) => g.venue === v.id);
        const mine = acc.filter((g) => g.venue === v.id);
        return (
          <g key={v.id} className={`vnode ${sel === v.id ? 'sel' : ''} ${locked ? 'locked' : ''}`} onClick={() => setSel(sel === v.id ? null : v.id)} tabIndex={0} role="button" aria-label={`${v.name}${locked ? '（未解锁）' : ''}`} onKeyDown={(e) => e.key === 'Enter' && setSel(sel === v.id ? null : v.id)}>
            <circle cx={v.x} cy={v.y} r={v.tier === 1 ? 2.2 : v.tier === 2 ? 2.6 : 3} fill={locked ? '#b9ab8c' : mine.length ? '#c0392b' : '#f6e7c1'} stroke="#5b3a24" strokeWidth=".5" />
            {v.tier === 3 && <rect x={v.x - 1.2} y={v.y - 1.2} width="2.4" height="2.4" fill="#5b3a24" opacity=".6" />}
            <text x={v.x} y={v.y + 5.4} className="vname" textAnchor="middle">
              {v.name}
            </text>
            {offers.slice(0, 3).map((g, i) => (
              <g key={g.id} transform={`translate(${v.x - 2 + i * 3.2} ${v.y - 6})`}>
                <path d="M0 0v5" stroke="#5b3a24" strokeWidth=".4" />
                <path d="M0 0h3l-1 1.2 1 1.2h-3z" fill={TYPE_COLOR[g.type]} />
              </g>
            ))}
            {locked && <text x={v.x} y={v.y + 0.9} textAnchor="middle" className="lock">🔒</text>}
          </g>
        );
      })}
      <g>
        <rect x={HOME.x - 3} y={HOME.y - 3} width="6" height="6" rx="1" fill="#8e1b14" stroke="#f3e3c0" strokeWidth=".5" />
        <text x={HOME.x} y={HOME.y + 1.4} textAnchor="middle" className="home-t">班</text>
        <text x={HOME.x} y={HOME.y + 8} textAnchor="middle" className="vname">县城</text>
      </g>
      <g transform={`translate(${truck.x} ${truck.y - 5.5})`} className="truck">
        <text textAnchor="middle" fontSize="4.2">🚚</text>
      </g>
    </svg>
  );
}

function GigCard({ g }: { g: Gig }) {
  const { s, dispatch } = useGame();
  const v = VENUE_BY_ID[g.venue];
  const def = GIG_TYPES[g.type];
  const fit = g.status === 'open' ? canFit(s, g) : { ok: true as boolean, why: undefined as string | undefined };
  const km = kmBetween('home', g.venue);
  const fuel = legCost('home', g.venue) * 2;
  const td = tdays(s, 'home', g.venue);
  const [showHaggle, setShowHaggle] = useState(false);
  const open = g.status === 'open';
  const daysToStart = g.start - s.day;
  return (
    <article className={`card gig t-${g.type} ${open ? '' : 'accepted'}`}>
      <div className="gig-head">
        <span className="chip type" style={{ background: TYPE_COLOR[g.type] }}>
          {def.name}
        </span>
        <b>
          {v.name}
          {g.special === 'autumn' ? ' · 秋季大庙会' : ''}
        </b>
        <span className="muted">东家：{g.host}</span>
      </div>
      <p className="note">“{g.note}”</p>
      <div className="grid4">
        <div>
          <small>日期</small>
          <b>
            {dateText(g.start)}
            {g.days > 1 ? ` · ${g.days + (g.extraDays ?? 0)}天` : ''}
          </b>
        </div>
        <div>
          <small>包场价</small>
          <b className="money">{g.budget ? yen(g.budget) : '义务'}</b>
        </div>
        <div>
          <small>预计观众</small>
          <b>{g.audience} 人</b>
        </div>
        <div>
          <small>路程</small>
          <b>
            {km} 公里 · {td === 0 ? '当日到' : `${td} 天`}
          </b>
        </div>
      </div>
      <div className="chips">
        {g.wants.map((t) => (
          <span key={t} className="chip like">
            爱看 {t}
          </span>
        ))}
        {def.dislikes.map((t) => (
          <span key={t} className="chip dislike">
            忌 {t}
          </span>
        ))}
        {!v.stage && <span className="chip warn">没戏台</span>}
        {!v.back && <span className="chip warn">没后台</span>}
        {v.shelter && <span className="chip ok">有雨棚</span>}
      </div>
      <p className="req">要求：{def.req}</p>
      {g.rival && (
        <p className="req">
          对手同乐班实力约 <b>{g.rival}</b>：三天平均掌声要超过它。
        </p>
      )}
      {open ? (
        <>
          <div className="gig-foot">
            <small className="muted">
              请柬还剩 {Math.max(0, g.deadline - s.day)} 天 · 往返油费约 {yen(fuel)}
            </small>
            {!fit.ok && <small className="bad">⛔ {fit.why}</small>}
          </div>
          <div className="btns">
            <button
              className="btn primary"
              disabled={!fit.ok}
              onClick={() => {
                dispatch({ type: 'accept', id: g.id });
              }}
            >
              接单（订金 {yen(g.budget * 0.3)}）
            </button>
            {!g.haggled && g.budget > 0 && (
              <button className="btn" onClick={() => setShowHaggle(!showHaggle)} aria-expanded={showHaggle}>
                谈价 ▾
              </button>
            )}
            <button className="btn ghost" onClick={() => dispatch({ type: 'decline', id: g.id })}>
              婉拒
            </button>
          </div>
          {showHaggle && !g.haggled && (
            <div className="btns haggle">
              {[10, 20, 35].map((p) => (
                <button
                  key={p}
                  className="btn tiny"
                  onClick={() => {
                    dispatch({ type: 'haggle', id: g.id, pct: p });
                    setShowHaggle(false);
                  }}
                >
                  要加 {p}%
                </button>
              ))}
              <button
                className="btn tiny"
                onClick={() => {
                  dispatch({ type: 'discount', id: g.id });
                  setShowHaggle(false);
                }}
              >
                让价 8%（结交东家）
              </button>
              <small className="muted">要价越高越容易黄；黄了东家会转头找别的班子。</small>
            </div>
          )}
        </>
      ) : (
        <div className="gig-foot">
          <b className="ok">已接 · 订金 {yen(g.deposit)}</b>
          <small className="muted">
            {daysToStart > 0 ? `还有 ${daysToStart} 天开演` : s.day <= gigEnd(g) ? '正在进行' : ''}
          </small>
          {g.shows.length === 0 && (
            <button className="btn tiny ghost" onClick={() => dispatch({ type: 'cancel', id: g.id })}>
              违约退单
            </button>
          )}
        </div>
      )}
    </article>
  );
}

export function Board() {
  const { s } = useGame();
  const [sel, setSel] = useState<string | null>(null);
  const [view, setView] = useState<'open' | 'accepted' | 'done'>('open');
  const open = s.gigs.filter((g) => g.status === 'open').sort((a, b) => a.start - b.start);
  const acc = acceptedGigs(s);
  const done = s.gigs.filter((g) => g.status === 'done').sort((a, b) => b.start - a.start);
  const filter = (list: Gig[]) => (sel ? list.filter((g) => g.venue === sel) : list);
  const list = view === 'open' ? filter(open) : view === 'accepted' ? filter(acc) : filter(done);
  return (
    <div className="board">
      <section className="card mapcard">
        <h2>巡演地图</h2>
        <MapView s={s} sel={sel} setSel={setSel} />
        <div className="legend">
          {Object.entries(TYPE_COLOR).map(([k, c]) => (
            <span key={k}>
              <i style={{ background: c }} />
              {GIG_TYPES[k as keyof typeof GIG_TYPES].name}
            </span>
          ))}
          <span>
            <i className="dash" />
            已排路线
          </span>
        </div>
        <p className="muted small">
          点地名看那里的请柬。邻县要「乡班」（声望 100），州府要「名班」（声望 300）。连着跑相邻的台口，路费吃住省得多。
        </p>
        {sel && (
          <button className="btn tiny" onClick={() => setSel(null)}>
            取消筛选：{VENUE_BY_ID[sel].name}
          </button>
        )}
      </section>
      <section className="offers">
        <div className="tabs sub" role="tablist">
          <button role="tab" aria-selected={view === 'open'} className={view === 'open' ? 'on' : ''} onClick={() => setView('open')}>
            待接请柬 <em>{open.length}</em>
          </button>
          <button role="tab" aria-selected={view === 'accepted'} className={view === 'accepted' ? 'on' : ''} onClick={() => setView('accepted')}>
            已接 <em>{acc.length}</em>
          </button>
          <button role="tab" aria-selected={view === 'done'} className={view === 'done' ? 'on' : ''} onClick={() => setView('done')}>
            战绩 <em>{done.length}</em>
          </button>
        </div>
        {view === 'done'
          ? list.slice(0, 20).map((g) => (
              <article key={g.id} className="card gig done">
                <b>
                  {VENUE_BY_ID[g.venue].name}
                  {GIG_TYPES[g.type].name}
                </b>{' '}
                <span className="muted">{dateText(g.start)}</span>
                <p>{g.summary}</p>
                {g.result?.win != null && <p className={g.result.win ? 'ok' : 'bad'}>{g.result.win ? '🏆 对台戏获胜' : '对台戏落败'}</p>}
              </article>
            ))
          : list.map((g) => <GigCard key={g.id} g={g} />)}
        {list.length === 0 && (
          <p className="empty">
            {view === 'open' ? '暂时没有请柬。每周一、每月初情报板会刷新。' : view === 'accepted' ? '还没接台口。去「待接请柬」看看。' : '还没有演过的台口。'}
          </p>
        )}
      </section>
    </div>
  );
}
