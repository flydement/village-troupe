export const ROLES = ['小生', '花旦', '老生', '丑角', '武生'] as const;
export type Role = (typeof ROLES)[number];
export type Temper = '温和' | '普通' | '大牌' | '拧';
export type Weather = 'sunny' | 'cloudy' | 'rain' | 'storm' | 'snow';
export type GigType = 'temple' | 'birthday' | 'ancestral' | 'shop' | 'duel' | 'theatre';
export type Tag =
  | '喜庆' | '热闹' | '打戏' | '喜剧' | '庄重' | '忠孝' | '传统' | '悲情' | '折子' | '现代' | '精品' | '绝活' | '文戏' | '武戏' | '团圆';

export interface Actor {
  id: string;
  name: string;
  role: Role;
  alt?: Role;
  sing: number;
  body: number;
  stage: number;
  fans: number;
  temper: Temper;
  loyalty: number;
  wage: number;
  skills: string[];
  bio: string;
  /** 病假剩余天数 */
  sick: number;
  mood: number;
  fatigue: number;
  strike: boolean;
  shows: number;
  /** 来自出师学徒 */
  grad?: boolean;
}

export interface Apprentice {
  id: string;
  name: string;
  progress: number;
  mentor: string;
}

export interface PlayState {
  known: boolean;
  prof: number;
  frags: number;
}

export type GigStatus = 'open' | 'accepted' | 'done' | 'failed' | 'declined';
export type Special = 'autumn' | 'charity' | 'debt' | 'duel';

export interface ShowResult {
  day: number;
  playId: string | null;
  cast: Record<string, string>;
  applause: number;
  audience: number;
  tips: number;
  mistakes: number;
  missed?: boolean;
  encore?: number;
}

export interface Gig {
  id: number;
  venue: string;
  type: GigType;
  host: string;
  start: number;
  days: number;
  budget: number;
  audience: number;
  wants: Tag[];
  note: string;
  deadline: number;
  status: GigStatus;
  deposit: number;
  haggled: boolean;
  special?: Special;
  rival?: number;
  shows: ShowResult[];
  /** 完结后的一句话 */
  summary?: string;
  extraDays?: number;
  result?: { applause: number; net: number; fame: number; win?: boolean };
}

export interface Trip {
  from: string;
  to: string;
  left: number;
}

export interface PendingChoice {
  label: string;
  hint?: string;
  disabled?: string;
}

export interface PendingEvent {
  id: string;
  title: string;
  text: string;
  choices: PendingChoice[];
  ctx: Record<string, number | string>;
  result?: string;
}

export interface ActResult {
  idx: number;
  applause: number;
  mistake: boolean;
  rescued?: 'ok' | 'bad' | 'none';
  line: string;
}

export interface ShowSession {
  gigId: number;
  playId: string;
  cast: Record<string, string>;
  act: number;
  acts: ActResult[];
  awaitRescue: boolean;
  tips: number;
  audience: number;
  done: boolean;
  rush: boolean;
  mods: { aud: number; appl: number };
}

export interface LedgerRow {
  day: number;
  label: string;
  amount: number;
}

export interface MonthBook {
  name: string;
  income: number;
  expense: number;
  gigs: number;
  fame: number;
  cash: number;
}

export type Ending = 'capital' | 'heritage' | 'solo' | 'famous' | 'village' | 'grass' | 'scatter';

export interface Flags {
  soloShows: number;
  borrowed: boolean;
  borrowedOwed: boolean;
  debtGigMade: boolean;
  autumnMade: boolean;
  autumnWon: boolean;
  charityDone: number;
  tutorial: number;
  copyOk: boolean;
  skillToken: number;
  resident: number;
  residentPaid: boolean;
  seenTips: string[];
  cool: Record<string, number>;
}

export interface GameState {
  v: number;
  rng: number;
  day: number;
  cash: number;
  fame: number;
  peakFame: number;
  morale: number;
  truck: { kind: 'old' | 'van' | 'bus'; cond: number };
  costume: 0 | 1 | 2;
  costumeDamaged: number;
  tent: boolean;
  sound: boolean;
  musicians: number;
  hands: number;
  actors: Actor[];
  apprentices: Apprentice[];
  gradCount: number;
  plays: Record<string, PlayState>;
  gigs: Gig[];
  nextGig: number;
  loc: string;
  trip: Trip | null;
  slots: number;
  weather: Weather[];
  rest: boolean;
  restMonths: number;
  unpaid: number;
  showDue: number | null;
  showing: ShowSession | null;
  pending: PendingEvent | null;
  queue: PendingEvent[];
  dayMods: { aud: number; appl: number };
  attn: string | null;
  log: string[];
  ledger: LedgerRow[];
  month: MonthBook;
  books: MonthBook[];
  rel: { zhou: number; zhao: number };
  flags: Flags;
  stats: { shows: number; audience: number; tips: number; applauseSum: number; gigs: number; starLead: number; starShows: number; flops: number; hits: number };
  opts: { autoRehearse: boolean; sound: boolean };
  ended: Ending | null;
}
