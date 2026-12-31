import type { Actor, GigType, Role, Tag } from './types';

export const TOTAL_DAYS = 360;
export const START_CASH = 20000;
export const FOOD_PER_HEAD = 30;
export const FUEL_PER_KM = 1.2;
export const KM_PER_UNIT = 3;

/* ─────────── 台口类型 ─────────── */
export interface GigTypeDef {
  name: string;
  days: [number, number];
  budget: [number, number];
  aud: [number, number];
  likes: Tag[];
  dislikes: Tag[];
  req: string;
  tag: string;
}

export const GIG_TYPES: Record<GigType, GigTypeDef> = {
  temple: { name: '庙会', days: [2, 3], budget: [4000, 8000], aud: [300, 800], likes: ['热闹', '打戏', '喜剧'], dislikes: [], req: '要“正戏”开场（90 分钟以上的戏），不能冷场', tag: '热闹' },
  birthday: { name: '寿宴', days: [1, 1], budget: [2000, 4000], aud: [80, 200], likes: ['喜庆', '折子', '团圆'], dislikes: ['悲情'], req: '忌悲情戏，东家爱点加演', tag: '喜庆' },
  ancestral: { name: '祠堂', days: [2, 3], budget: [4500, 9000], aud: [200, 500], likes: ['庄重', '忠孝', '传统'], dislikes: ['喜剧'], req: '仪式流程严格，台上失误要被多挑一份理', tag: '庄重' },
  shop: { name: '开业', days: [1, 1], budget: [2500, 5000], aud: [100, 300], likes: ['热闹', '现代', '喜庆'], dislikes: ['悲情'], req: '时间卡得死，场地常没后台', tag: '快节奏' },
  duel: { name: '对台戏', days: [3, 3], budget: [3000, 7000], aud: [500, 1200], likes: ['绝活', '打戏', '热闹'], dislikes: [], req: '与同乐班同场比掌声，赢家拿双份', tag: '比拼' },
  theatre: { name: '剧院', days: [1, 2], budget: [4000, 9000], aud: [200, 600], likes: ['精品', '悲情', '传统'], dislikes: ['喜剧'], req: '要讲究以上的行头，城里评委看得细', tag: '精品' },
};

/* ─────────── 剧目 ─────────── */
export interface PlayDef {
  id: string;
  name: string;
  kind: string;
  roles: Role[];
  minutes: number;
  diff: 1 | 2 | 3 | 4;
  tags: Tag[];
  suit: GigType[];
  rehearse: number;
  tip: number;
  sing: number;
  start: boolean;
  need: number;
  note: string;
}

export const PLAYS: PlayDef[] = [
  { id: 'longfeng', name: '龙凤灯', kind: '喜庆文戏', roles: ['小生', '花旦'], minutes: 100, diff: 2, tags: ['喜庆', '文戏'], suit: ['temple', 'birthday'], rehearse: 4, tip: 1.0, sing: 0.7, start: true, need: 0, note: '开局自带，稳当的看家戏' },
  { id: 'jinbang', name: '金榜记', kind: '团圆文戏', roles: ['小生', '老生', '花旦'], minutes: 110, diff: 2, tags: ['团圆', '喜庆', '文戏'], suit: ['birthday', 'shop'], rehearse: 4, tip: 1.0, sing: 0.7, start: true, need: 0, note: '开局自带，东家爱点' },
  { id: 'huyi', name: '义虎山', kind: '武戏', roles: ['武生', '丑角'], minutes: 90, diff: 3, tags: ['打戏', '热闹', '武戏'], suit: ['temple', 'duel'], rehearse: 6, tip: 1.5, sing: 0.25, start: true, need: 0, note: '开局自带，容易出彩也容易受伤' },
  { id: 'qingfeng', name: '清风亭', kind: '忠孝大戏', roles: ['老生', '花旦'], minutes: 130, diff: 3, tags: ['忠孝', '庄重', '传统', '文戏'], suit: ['ancestral'], rehearse: 6, tip: 1.0, sing: 0.75, start: false, need: 2, note: '集齐 2 卷残本整理解锁' },
  { id: 'qiaoyin', name: '巧姻缘', kind: '喜剧', roles: ['丑角', '花旦', '小生'], minutes: 95, diff: 2, tags: ['喜剧', '热闹', '喜庆'], suit: ['temple', 'shop'], rehearse: 4, tip: 1.5, sing: 0.5, start: false, need: 2, note: '集齐 2 卷残本整理解锁' },
  { id: 'shuangbai', name: '双拜堂', kind: '喜庆折子', roles: ['小生', '花旦', '老生'], minutes: 70, diff: 1, tags: ['喜庆', '折子', '团圆'], suit: ['birthday'], rehearse: 3, tip: 0.5, sing: 0.6, start: false, need: 2, note: '适合寿宴与暖场' },
  { id: 'hanjiang', name: '寒江渡', kind: '悲情文戏', roles: ['老生', '花旦'], minutes: 120, diff: 3, tags: ['悲情', '精品', '传统', '文戏'], suit: ['theatre'], rehearse: 8, tip: 0.5, sing: 0.8, start: false, need: 3, note: '城里评委喜欢，乡村观众嫌闷' },
  { id: 'baiyao', name: '百鸟朝凤', kind: '绝活戏', roles: ['花旦', '武生', '丑角'], minutes: 100, diff: 4, tags: ['绝活', '打戏', '热闹', '精品'], suit: ['duel', 'temple'], rehearse: 10, tip: 2.0, sing: 0.4, start: false, need: 3, note: '需集齐 3 卷残卷，并有 3 项绝活在班才能排' },
];
export const PLAY_BY_ID: Record<string, PlayDef> = Object.fromEntries(PLAYS.map((p) => [p.id, p]));

export function matchScore(type: GigType, play: PlayDef, wants?: Tag[]): number {
  const def = GIG_TYPES[type];
  const likes = new Set<Tag>([...def.likes, ...(wants ?? [])]);
  let s = 40;
  for (const t of play.tags) if (likes.has(t)) s += 16;
  if (play.suit.includes(type)) s += 14;
  for (const t of play.tags) if (def.dislikes.includes(t)) s -= 38;
  return Math.max(0, Math.min(100, s));
}

/* ─────────── 绝活 ─────────── */
export interface SkillDef { id: string; name: string; role: Role; blurb: string }
export const SKILLS: SkillDef[] = [
  { id: 'lingzi', name: '翎子功', role: '小生', blurb: '翎子在头上翻飞如活物' },
  { id: 'shuixiu', name: '水袖', role: '花旦', blurb: '一抖一收，情意都在袖里' },
  { id: 'bianlian', name: '变脸', role: '丑角', blurb: '转身一抹，换了一张脸' },
  { id: 'gaotai', name: '高台翻', role: '武生', blurb: '三张桌子叠高，一个跟头翻下' },
  { id: 'rankou', name: '髯口功', role: '老生', blurb: '一把长髯，喜怒哀乐全在抖动里' },
];
export const SKILL_BY_ID: Record<string, SkillDef> = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

/* ─────────── 角儿 ─────────── */
export function makeActor(a: Partial<Actor> & Pick<Actor, 'id' | 'name' | 'role' | 'sing' | 'body' | 'stage' | 'fans' | 'temper' | 'wage' | 'bio'>): Actor {
  return { loyalty: 70, skills: [], sick: 0, mood: 65, fatigue: 0, strike: false, shows: 0, ...a };
}

export const START_ACTORS = (): Actor[] => [
  makeActor({ id: 'yulan', name: '筱玉兰', role: '花旦', sing: 88, body: 80, stage: 90, fans: 70, temper: '大牌', loyalty: 60, wage: 4200, bio: '台柱子，唱腔一绝，爱面子，要单独化妆间。' }),
  makeActor({ id: 'changgeng', name: '陈长庚', role: '老生', sing: 85, body: 70, stage: 82, fans: 55, temper: '温和', loyalty: 85, wage: 3200, bio: '戏骨，能教徒弟，压得住祠堂大戏。' }),
  makeActor({ id: 'fuzi', name: '小福子', role: '丑角', sing: 70, body: 88, stage: 86, fans: 50, temper: '普通', loyalty: 72, wage: 1800, bio: '救场王，会现挂，庙会观众最爱。' }),
  makeActor({ id: 'asi', name: '武阿四', role: '武生', sing: 65, body: 92, stage: 80, fans: 45, temper: '拧', loyalty: 62, wage: 2000, bio: '翻打扑跌一流，脾气冲，容易和东家起冲突。' }),
  makeActor({ id: 'aheng', name: '阿蘅', role: '小生', sing: 78, body: 75, stage: 76, fans: 40, temper: '温和', loyalty: 75, wage: 2300, bio: '年轻，成长空间大，可被培养成新台柱。' }),
];

export const HIRE_ACTOR = (): Actor =>
  makeActor({ id: 'yue', name: '月娥', role: '花旦', alt: '花旦', sing: 72, body: 68, stage: 70, fans: 30, temper: '普通', loyalty: 55, wage: 1600, bio: '替补花旦，能补位，稳定性一般。' });

export const APPRENTICE_NAME = '小石头';
export const APPRENTICE_FEE = 800;

/* ─────────── 地图与台口 ─────────── */
export type Tier = 1 | 2 | 3;
export interface VenueDef {
  id: string;
  name: string;
  x: number;
  y: number;
  road: number;
  fest: number;
  taste: '文' | '武' | '均';
  stage: boolean;
  shelter: boolean;
  back: boolean;
  tier: Tier;
  types: GigType[];
  host: string;
  toll: number;
  note: string;
}

const L = (id: string, name: string, x: number, y: number, road: number, fest: number, taste: VenueDef['taste'], stage: boolean, shelter: boolean, back: boolean, host: string, note: string, types: GigType[] = ['temple', 'birthday', 'ancestral', 'shop']): VenueDef => ({
  id, name, x, y, road, fest, taste, stage, shelter, back, tier: 1, types, host, toll: 0, note,
});
const N = (id: string, name: string, x: number, y: number, road: number, fest: number, taste: VenueDef['taste'], host: string, note: string): VenueDef => ({
  id, name, x, y, road, fest, taste, stage: true, shelter: false, back: true, tier: 2, types: ['temple', 'birthday', 'ancestral'], host, toll: 100, note,
});
const Z = (id: string, name: string, x: number, y: number, host: string, note: string): VenueDef => ({
  id, name, x, y, road: 1, fest: 0, taste: '文', stage: true, shelter: true, back: true, tier: 3, types: ['theatre'], host, toll: 200, note,
});

export const HOME = { id: 'home', name: '县城（春和班驻地）', x: 50, y: 50 };

export const VENUES: VenueDef[] = [
  L('liuhe', '柳河镇', 57, 42, 1.0, 2, '均', true, true, true, '老周', '本县最大的庙会，会首老周说了算。'),
  L('taoxi', '桃溪村', 42, 40, 1.1, 3, '文', false, false, false, '桃溪里正', '临溪的小村，没有戏台，要自己搭。'),
  L('qingshi', '青石埠', 66, 53, 1.2, 8, '武', true, false, true, '埠头会', '码头苦力多，爱看打戏。'),
  L('baita', '白塔乡', 48, 60, 1.0, 9, '均', true, true, false, '白塔乡绅', '塔下有戏台，带雨棚。'),
  L('yunling', '云岭村', 36, 52, 1.4, 10, '文', false, false, false, '云岭族长', '山路难走，祠堂老，规矩多。'),
  L('shuangqiao', '双桥镇', 62, 62, 1.0, 1, '均', true, true, true, '商会', '商铺多，开业和寿宴不少。'),
  L('shiliu', '石榴坡', 30, 34, 1.3, 8, '武', false, false, false, '坡上乡亲', '山坡村，观众淳朴热情。'),
  L('longquan', '龙泉铺', 44, 28, 1.2, 4, '文', true, false, true, '龙泉铺会', '泉边老戏台，爱听老戏。'),
  L('lihua', '梨花坞', 70, 36, 1.2, 3, '文', true, true, false, '坞主', '开春梨花时办庙会。'),
  L('dongshan', '东山口', 75, 48, 1.3, 7, '武', false, false, false, '山口会', '山口风大，棚布要结实。'),
  L('yuliang', '渔梁渡', 52, 76, 1.1, 6, '均', true, false, false, '渡口乡老', '渡口人家，有摆渡过河的路费。'),
  L('xinan', '新安镇', 24, 56, 1.0, 12, '均', true, true, true, '新安宗祠', '腊月祭祖，年戏热闹。'),
  N('beiguan', '北关镇', 50, 12, 1.1, 2, '均', '北关会首', '邻县大镇，名班抢着来。'),
  N('pingyang', '平阳县城', 86, 22, 1.0, 9, '文', '平阳商会', '邻县县城，戏迷讲究。'),
  N('dingyuan', '定远堡', 92, 60, 1.3, 10, '武', '堡主', '老军堡，武戏最旺。'),
  N('fengtai', '凤台镇', 84, 88, 1.2, 4, '均', '凤台乡老', '南边富庶镇，寿宴体面。'),
  N('qinghe', '清河埠', 50, 94, 1.1, 6, '均', '清河船帮', '船帮办庙会，出手大方。'),
  N('nanxi', '南溪寨', 14, 84, 1.5, 11, '文', '寨老', '山寨路难走，规矩古。'),
  N('hexi', '河西庄', 8, 48, 1.2, 12, '均', '庄主', '西面大庄，祠堂祭祖盛。'),
  N('yunmeng', '云梦泽边', 14, 18, 1.4, 3, '文', '渔业社', '水乡小镇，爱听文戏。'),
  Z('zhou1', '州府大戏院', 90, 8, '戏院经理', '州府老字号戏院，座位上千。'),
  Z('zhou2', '梨园会馆', 82, 12, '会馆董事', '行里人看戏的地方，最挑剔。'),
  Z('zhou3', '景区古戏台', 96, 16, '文旅公司', '景区驻场，游客多。'),
  Z('zhou4', '国风剧场', 76, 6, '剧场总监', '新派剧场，要精品。'),
];
export const VENUE_BY_ID: Record<string, VenueDef> = Object.fromEntries(VENUES.map((v) => [v.id, v]));

export function kmBetween(a: string, b: string): number {
  if (a === b) return 0;
  const A = a === 'home' ? HOME : VENUE_BY_ID[a];
  const B = b === 'home' ? HOME : VENUE_BY_ID[b];
  return Math.round(Math.hypot(A.x - B.x, A.y - B.y) * KM_PER_UNIT);
}

export const TRUCKS = {
  old: { name: '二手卡车', dayKm: 60, breakMul: 1, price: 0 },
  van: { name: '厢式货车', dayKm: 85, breakMul: 0.55, price: 18000 },
  bus: { name: '小客车+道具车', dayKm: 120, breakMul: 0.3, price: 35000 },
} as const;

export const COSTUME_NAMES = ['普通行头', '讲究行头', '名班行头'] as const;
export const COSTUME_PRICE = [0, 6000, 16000] as const;
export const TENT_PRICE = 1500;
export const SOUND_PRICE = 4000;

export const LEVELS = [
  { n: 1, name: '草台戏班', min: 0 },
  { n: 2, name: '乡班', min: 100 },
  { n: 3, name: '名班', min: 300 },
  { n: 4, name: '省城大班', min: 600 },
] as const;
export function levelOf(fame: number) {
  let lv: (typeof LEVELS)[number] = LEVELS[0];
  for (const l of LEVELS) if (fame >= l.min) lv = l;
  return lv;
}

export const ENDINGS: Record<string, { title: string; text: string }> = {
  capital: { title: '省城大班', text: '锣鼓声传到了省城。春和班换了新车新行头，戏单上印着你的班名，连州府的老先生也说：这班子，有根。' },
  heritage: { title: '老戏薪传', text: '残卷整理成了戏，绝活传给了徒弟。台下的人也许不记得班主是谁，但那些老戏，又在台上活了起来。' },
  solo: { title: '名角独角戏', text: '一座戏台，大半观众是冲着台柱子来的。她站在台中，满堂喝彩，可台下的人都知道，她若走了，班子也就散了。' },
  famous: { title: '名班夺魁', text: '秋季大庙会的对台戏，春和班胜了。十里八乡都在说：春和班的锣鼓一响，别的班子就得让路。' },
  village: { title: '乡班立足', text: '一年下来，春和班在本县站稳了脚跟。账上有盈余，台口有熟客，明年还能接着唱。' },
  grass: { title: '草台勉强', text: '一年过去，春和班还是那个草台班子，勉强撑着没散。明年再试一次吧。' },
  scatter: { title: '草台散伙', text: '包银发不出，人心就散了。最后一次卸台那天，没有人说话，只有风吹着空荡荡的幕布。' },
};

/** 台口请柬里东家的口吻 */
export const REQUEST_LINES: Record<GigType, string[]> = {
  temple: ['今年的会期定了，请春和班来撑台面。', '全村老小都盼着，班主千万赏脸。'],
  birthday: ['家里老太太做寿，想请班子来热闹热闹。', '孙子满月，办几桌酒，请你们来唱一出。'],
  ancestral: ['宗祠重修落成，要请正经的班子唱大戏。', '清明祭祖，照规矩要唱三天。'],
  shop: ['新铺子开张，想请班子来压压场。', '商会办开业，要一出热闹快节奏的。'],
  duel: ['对台戏，一块地方两个班子，拿掌声说话。'],
  theatre: ['戏院档期有空，请春和班来试一场。'],
};
