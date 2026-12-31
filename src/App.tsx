import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Action, reduce } from './engine/actions';
import { isMarketDay } from './engine/calendar';
import { createGame } from './engine/day';
import { backupBadSave, clearSave, hasSave, loadGame, saveGame } from './engine/save';
import type { GameState } from './engine/types';
import { Board } from './ui/Board';
import { type TabId, GameCtx } from './ui/context';
import { Ledger } from './ui/Ledger';
import { Market } from './ui/Market';
import { EndingModal, EventModal } from './ui/Modals';
import { Repertoire } from './ui/Repertoire';
import { ShowModal } from './ui/ShowModal';
import { Start } from './ui/Start';
import { TopBar, hint } from './ui/TopBar';
import { Troupe } from './ui/Troupe';
import { type Sfx, play, setSoundEnabled } from './ui/sound';

const SFX: Partial<Record<Action['type'], Sfx>> = { accept: 'coin', endDay: 'bell', fast: 'bell', buy: 'coin', recruit: 'coin', borrow: 'coin', choose: 'click', rehearse: 'click' };
const TABS: { id: TabId; name: string }[] = [
  { id: 'board', name: '台口' },
  { id: 'troupe', name: '戏班' },
  { id: 'plays', name: '剧目' },
  { id: 'market', name: '集市' },
  { id: 'ledger', name: '账本' },
];
const DAY_MS = 10000;

export default function App() {
  const [game, setGame] = useState<GameState | null>(null);
  const ref = useRef<GameState | null>(null);
  const [tab, setTab] = useState<TabId>('board');
  const [speed, setSpeed] = useState(0);
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const toastId = useRef(0);

  const toast = useCallback((text: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-3), { id, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const dispatch = useCallback(
    (a: Action) => {
      if (!ref.current) return;
      const { state, msg } = reduce(ref.current, a);
      ref.current = state;
      setGame(state);
      saveGame(state);
      if (msg) toast(msg);
      const sfx = SFX[a.type];
      if (sfx && !msg) play(sfx);
    },
    [toast],
  );

  const begin = useCallback((s: GameState) => {
    ref.current = s;
    setGame(s);
    setSpeed(0);
    setTab('board');
  }, []);

  useEffect(() => {
    setSoundEnabled(game?.opts.sound ?? true);
  }, [game?.opts.sound]);

  // 自动前进：遇到要紧事自动暂停
  useEffect(() => {
    if (!speed || !game || game.ended) return;
    const id = window.setInterval(() => {
      const cur = ref.current;
      if (!cur) return;
      if (cur.pending || cur.showDue != null || cur.showing) {
        setSpeed(0);
        return;
      }
      dispatch({ type: 'endDay' });
      const next = ref.current;
      if (next && (next.attn || next.pending || next.showDue != null || next.ended)) {
        setSpeed(0);
        if (next.attn) toast(`⏸ ${next.attn}`);
      }
    }, DAY_MS / speed);
    return () => window.clearInterval(id);
  }, [speed, game?.ended, dispatch, toast]); // eslint-disable-line react-hooks/exhaustive-deps

  const ctx = useMemo(() => (game ? { s: game, dispatch, toast, goto: setTab } : null), [game, dispatch, toast]);

  if (!game || !ctx) {
    return (
      <Start
        canContinue={hasSave()}
        onNew={() => begin(createGame())}
        onContinue={() => {
          const s = loadGame();
          if (s) begin(s);
          else {
            backupBadSave();
            begin(createGame());
          }
        }}
      />
    );
  }

  const backToStart = () => {
    ref.current = null;
    setGame(null);
  };
  const newYear = () => {
    clearSave();
    begin(createGame());
  };
  const s = game;
  const badge: Partial<Record<TabId, string | number>> = {
    board: s.gigs.filter((g) => g.status === 'open').length || '',
    troupe: s.actors.some((a) => a.strike) ? '!' : '',
    market: isMarketDay(s.day) ? '开' : '',
  };

  return (
    <GameCtx.Provider value={ctx}>
      <div className="app">
        <TopBar speed={speed} setSpeed={setSpeed} onNew={backToStart} />
        <div className="hintbar" role="status">
          <span>📣</span> {hint(s)}
        </div>
        <nav className="tabs" role="tablist" aria-label="主菜单">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
              {t.name}
              {badge[t.id] ? <em>{badge[t.id]}</em> : null}
            </button>
          ))}
        </nav>
        <main className="main">
          {tab === 'board' && <Board />}
          {tab === 'troupe' && <Troupe />}
          {tab === 'plays' && <Repertoire />}
          {tab === 'market' && <Market />}
          {tab === 'ledger' && <Ledger onNew={backToStart} />}
        </main>
        <ShowModal />
        <EventModal />
        <EndingModal onNew={newYear} />
        <div className="toasts" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className="toast">
              {t.text}
            </div>
          ))}
        </div>
      </div>
    </GameCtx.Provider>
  );
}
