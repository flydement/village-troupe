import { createContext, useContext } from 'react';
import type { Action } from '../engine/actions';
import type { GameState } from '../engine/types';

export interface Ctx {
  s: GameState;
  dispatch: (a: Action) => void;
  toast: (msg: string) => void;
  goto: (tab: TabId) => void;
}
export type TabId = 'board' | 'troupe' | 'plays' | 'market' | 'ledger';
export const GameCtx = createContext<Ctx>(null as unknown as Ctx);
export const useGame = (): Ctx => useContext(GameCtx);
