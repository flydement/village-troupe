import { COSTUME_PRICE, PLAY_BY_ID, SOUND_PRICE, TENT_PRICE, TRUCKS } from '../engine/data';
import { isMarketDay } from '../engine/calendar';
import { MARKET_FRAG_PRICE, marketFrag } from '../engine/actions';
import type { MarketItem } from '../engine/actions';
import { useGame } from './context';
import { yen } from './format';

interface Item {
  id: MarketItem;
  name: string;
  desc: string;
  price: number;
  disabled?: string;
}

export function Market() {
  const { s, dispatch } = useGame();
  const open = isMarketDay(s.day);
  const next = s.day % 30 <= 14 ? 14 - (s.day % 30) : 44 - (s.day % 30);
  const frag = marketFrag(s);
  const items: Item[] = [
    { id: 'frag', name: frag ? `残卷《${PLAY_BY_ID[frag].name}》` : '残卷', desc: '本月摊上有的一卷，集齐后可整理成戏。', price: MARKET_FRAG_PRICE, disabled: frag ? undefined : '戏都会了' },
    { id: 'medicine', name: '药材', desc: '给病着的角儿抓一副药，立刻好。', price: 200, disabled: s.actors.some((a) => a.sick > 0) ? undefined : '班里没人病着' },
    { id: 'fixTruck', name: '保养车辆', desc: '车况 +25，抛锚少一些。', price: 600 },
    { id: 'fixCostume', name: '修补行头', desc: '泡过水的行头修好，高规格台口可以接了。', price: 1200, disabled: s.costumeDamaged > 0 ? undefined : '行头完好' },
    { id: 'tent', name: '防晒防雨棚', desc: '雨天观众少得没那么多，也不用冒雨开演。', price: TENT_PRICE, disabled: s.tent ? '已有' : undefined },
    { id: 'sound', name: '全套音响', desc: '大场子不费嗓子，演出 +2。', price: SOUND_PRICE, disabled: s.sound ? '已有' : undefined },
    { id: 'costume1', name: '讲究行头', desc: '台上亮堂，东家有面子，演出 +2。剧院台口的基本要求。', price: COSTUME_PRICE[1], disabled: s.costume >= 1 ? '已有' : undefined },
    { id: 'costume2', name: '名班行头', desc: '大红大金，名班气派，演出再 +2。', price: COSTUME_PRICE[2], disabled: s.costume >= 2 ? '已有' : s.costume < 1 ? '先买讲究行头' : undefined },
    { id: 'van', name: '厢式货车', desc: `转场每天 ${TRUCKS.van.dayKm} 公里，抛锚少近一半。`, price: TRUCKS.van.price, disabled: s.truck.kind !== 'old' ? '已有或已更好' : undefined },
    { id: 'bus', name: '小客车 + 道具车', desc: `转场每天 ${TRUCKS.bus.dayKm} 公里，很少抛锚。`, price: TRUCKS.bus.price, disabled: s.truck.kind === 'bus' ? '已有' : s.truck.kind === 'old' ? '先买厢式货车' : undefined },
    { id: 'musician', name: '请笛师/唢呐', desc: '乐师多一位，吹打更丰满，演出 +2（最多 4 位）。', price: 600, disabled: s.musicians >= 4 ? '乐师已满' : undefined },
    { id: 'hand', name: '请杂工', desc: '多一双手，搭台装车更利索，演出 +1。', price: 300, disabled: s.hands >= 2 ? '杂工已满' : undefined },
    { id: 'yue', name: '请月娥（替补花旦）', desc: '花旦月娥，月包银 ¥1,600，能补位。', price: 0, disabled: s.actors.some((a) => a.id === 'yue') ? '已在班里' : undefined },
  ];
  return (
    <div className="market">
      <section className="card">
        <h2>县里集市</h2>
        <p className={open ? 'ok' : 'muted'}>{open ? '今天十五，集市开张！' : `集市每月十五开张，还有 ${next} 天。`}</p>
        <p className="muted small">行头、乐器、药材、残卷摊都在这里。平日也可以逛，但要等到开集才能买。</p>
      </section>
      <div className="itemgrid">
        {items.map((it) => {
          const reason = !open ? '集市没开' : it.disabled ?? (s.cash < it.price ? '钱不够' : undefined);
          return (
            <article key={it.id} className="card item">
              <h3>{it.name}</h3>
              <p className="muted small">{it.desc}</p>
              <div className="btns">
                <button className="btn primary" disabled={!!reason} onClick={() => dispatch({ type: 'buy', item: it.id })}>
                  {it.price ? `买 ${yen(it.price)}` : '请来'}
                </button>
                {reason && <small className="muted">{reason}</small>}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
