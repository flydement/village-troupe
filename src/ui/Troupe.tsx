import { APPRENTICE_FEE, SKILLS, SKILL_BY_ID, TRUCKS, COSTUME_NAMES } from '../engine/data';
import { useGame } from './context';
import { Portrait } from './Portrait';
import { yen } from './format';
import type { Actor } from '../engine/types';

function Bar({ label, v }: { label: string; v: number }) {
  return (
    <div className="stat-bar" title={`${label} ${v}`}>
      <span>{label}</span>
      <div className="bar">
        <i style={{ width: `${v}%` }} />
      </div>
      <b>{v}</b>
    </div>
  );
}

function ActorCard({ a }: { a: Actor }) {
  const { s, dispatch } = useGame();
  const learnable = SKILLS.filter((k) => (k.role === a.role || k.role === a.alt) && !s.actors.some((x) => x.skills.includes(k.id)));
  const canLearn = a.skills.length < 2 && learnable.length > 0;
  return (
    <article className={`card actor ${a.strike ? 'strike' : ''} ${a.sick > 0 ? 'sick' : ''}`}>
      <div className="actor-top">
        <Portrait role={a.role} size={72} mood={a.mood} name={a.name} />
        <div>
          <h3>
            {a.name} <small>{a.role}{a.alt && a.alt !== a.role ? `/${a.alt}` : ''}</small>
          </h3>
          <div className="chips">
            <span className="chip">{a.temper}</span>
            <span className="chip">月包银 {yen(a.wage)}</span>
            {a.sick > 0 && <span className="chip warn">🤒 病假 {a.sick} 天</span>}
            {a.strike && <span className="chip bad">⚡ 罢演中</span>}
            {a.fatigue > 70 && <span className="chip warn">疲惫</span>}
            {a.mood < 30 && <span className="chip warn">心情差</span>}
            {a.grad && <span className="chip ok">出师</span>}
          </div>
        </div>
      </div>
      <p className="note">{a.bio}</p>
      <Bar label="唱功" v={a.sing} />
      <Bar label="身段" v={a.body} />
      <Bar label="台风" v={a.stage} />
      <Bar label="粉丝" v={a.fans} />
      <Bar label="心情" v={Math.round(a.mood)} />
      <Bar label="稳定" v={Math.round(a.loyalty)} />
      <div className="chips">
        {a.skills.map((k) => (
          <span key={k} className="chip skill" title={SKILL_BY_ID[k].blurb}>
            ✨ {SKILL_BY_ID[k].name}
          </span>
        ))}
        {a.skills.length === 0 && <span className="muted small">尚无绝活</span>}
      </div>
      {a.strike && (
        <div className="btns">
          <button className="btn tiny" onClick={() => dispatch({ type: 'soothe', actor: a.id, mode: 'talk' })}>
            顺毛（好话说尽）
          </button>
          <button className="btn tiny" disabled={s.cash < 1000} onClick={() => dispatch({ type: 'soothe', actor: a.id, mode: 'pay' })}>
            加钱 ¥1,000
          </button>
          <button className="btn tiny" onClick={() => dispatch({ type: 'soothe', actor: a.id, mode: 'solo' })}>
            给专场
          </button>
        </div>
      )}
      {canLearn && (s.flags.skillToken > 0 || s.fame >= 300) && (
        <details>
          <summary>学绝活{s.flags.skillToken > 0 ? `（偷师机会 ${s.flags.skillToken}）` : '（孙婆婆 ¥1,500）'}</summary>
          <div className="btns">
            {learnable.map((k) => (
              <button key={k.id} className="btn tiny" title={k.blurb} onClick={() => dispatch({ type: 'learn', actor: a.id, skill: k.id, free: s.flags.skillToken > 0 })}>
                {k.name}
              </button>
            ))}
          </div>
        </details>
      )}
    </article>
  );
}

export function Troupe() {
  const { s, dispatch } = useGame();
  const wages = s.actors.reduce((t, a) => t + a.wage, 0);
  return (
    <div className="troupe">
      <section className="card summary">
        <h2>春和班</h2>
        <div className="grid4">
          <div>
            <small>月包银（角儿）</small>
            <b className="money">{yen(wages)}</b>
          </div>
          <div>
            <small>乐师 / 杂工</small>
            <b>
              {s.musicians} / {s.hands}
            </b>
            <small>靠打赏分成与吃住</small>
          </div>
          <div>
            <small>车</small>
            <b>
              {TRUCKS[s.truck.kind].name} · {Math.round(s.truck.cond)}
            </b>
          </div>
          <div>
            <small>行头 / 雨棚 / 音响</small>
            <b>
              {COSTUME_NAMES[s.costume]}
              {s.costumeDamaged > 0 ? '（泡水）' : ''} · {s.tent ? '有' : '无'} · {s.sound ? '有' : '无'}
            </b>
          </div>
        </div>
        <div className="btns">
          <button className={`btn ${s.rest ? 'primary' : ''}`} onClick={() => dispatch({ type: 'rest' })} aria-pressed={s.rest} title="歇班：只发一半包银，不接新台口。淡季省钱，但名角可能被挖。">
            {s.rest ? '复工' : '歇班'}
          </button>
          <button className={`btn ${s.opts.autoRehearse ? 'on' : ''}`} onClick={() => dispatch({ type: 'autoRehearse' })} aria-pressed={s.opts.autoRehearse} title="过天时，自动把空闲时段用在下一场最需要的戏上">
            自动排练：{s.opts.autoRehearse ? '开' : '关'}
          </button>
        </div>
        {s.rest && <p className="muted small">歇班中：月底只发一半包银，不能接新台口。歇得越久，名角越可能被同行挖走。</p>}
      </section>

      <section className="card apprentices">
        <h2>学徒</h2>
        {s.apprentices.length === 0 && <p className="muted">没有学徒。招一个 10 到 16 岁的孩子跟班，需给家长拜师礼 {yen(APPRENTICE_FEE)}，4 个月左右出师。</p>}
        {s.apprentices.map((ap) => (
          <div key={ap.id} className="ap-row">
            <Portrait role="武生" size={44} name={ap.name} />
            <div>
              <b>{ap.name}</b> <small>师从 {s.actors.find((x) => x.id === ap.mentor)?.name ?? '班里'}</small>
              <div className="bar">
                <i style={{ width: `${Math.min(100, (ap.progress / 120) * 100)}%` }} />
              </div>
            </div>
          </div>
        ))}
        <div className="btns">
          <button className="btn" disabled={s.apprentices.length >= 2 || s.cash < APPRENTICE_FEE} onClick={() => dispatch({ type: 'recruit' })}>
            收徒（拜师礼 {yen(APPRENTICE_FEE)}）
          </button>
        </div>
        <p className="muted small">已出师 {s.gradCount} 人。出师的徒弟会留在班里当角儿，并继承师傅的绝活。</p>
      </section>

      <div className="actors">
        {s.actors.map((a) => (
          <ActorCard key={a.id} a={a} />
        ))}
      </div>
    </div>
  );
}
