/** 《那几天，有我》剧本与游戏状态类型定义（契约见 docs/story-spec.md） */

export interface ChapterMeta {
  id: number;
  title: string;
  subtitle?: string;
}

export interface StoryMeta {
  title: string;
  subtitle?: string;
  version?: string;
  start: string;
  chapters: ChapterMeta[];
}

export interface StatMeta {
  label: string;
  initial: number;
}

export interface StoryStats {
  care: StatMeta;
  trust: StatMeta;
}

export interface EndingMeta {
  title: string;
  cg: string;
  desc: string;
}

export interface Effects {
  care?: number;
  trust?: number;
}

export interface Choice {
  text: string;
  next: string;
  effects?: Effects;
  flags?: string[];
  reply?: string;
}

export interface Condition {
  careMin?: number;
  trustMin?: number;
  careMax?: number;
  trustMax?: number;
}

export interface GateRule {
  if: Condition;
  next: string;
}

export interface NodeBase {
  chapter: number;
  bg?: string;
  speaker?: string;
  portrait?: string | null;
  text?: string;
  sfx?: string;
  bgm?: string;
  /** 台词显示完成后自动推进的毫秒数（可选） */
  wait?: number;
}

export interface SayNode extends NodeBase {
  type: 'say';
  bg: string;
  text: string;
  next: string;
}

export interface ChoiceNode extends NodeBase {
  type: 'choice';
  bg: string;
  text: string;
  choices: Choice[];
}

export interface EndingGateNode extends NodeBase {
  type: 'ending_gate';
  rules: GateRule[];
  default: string;
}

export interface EndingNode extends NodeBase {
  type: 'ending';
  endingId: string;
  bg?: string;
  text: string;
  next: null;
}

export type StoryNode = SayNode | ChoiceNode | EndingGateNode | EndingNode;

export interface Story {
  meta: StoryMeta;
  stats: StoryStats;
  endings: Record<string, EndingMeta>;
  nodes: Record<string, StoryNode>;
}

/** 两个隐藏数值 */
export interface Stats {
  care: number;
  trust: number;
}

/** 运行时游戏状态（可序列化进存档） */
export interface GameState {
  nodeId: string;
  stats: Stats;
  flags: string[];
  unlockedEndings: string[];
}

export const STAT_KEYS = ['care', 'trust'] as const;
export type StatKey = (typeof STAT_KEYS)[number];

/** 4 个结局的固定顺序（图鉴 / 校验用） */
export const ENDING_ORDER = ['end_gentle', 'end_sincere', 'end_learning', 'end_chaos'] as const;
export type EndingId = (typeof ENDING_ORDER)[number];

export const ALLOWED_BG = [
  'bg_bedroom_boy',
  'bg_bedroom_girl',
  'bg_kitchen',
  'bg_convenience_store',
  'bg_living_room',
  'bg_balcony_night',
  'bg_street_morning',
  'bg_street_evening',
  'bg_clinic',
  'bg_title',
] as const;

export const ALLOWED_PORTRAIT = [
  'girl_normal',
  'girl_pain',
  'girl_smile',
  'girl_shy',
  'girl_angry',
  'girl_touched',
  'boy_normal',
  'boy_worry',
  'boy_smile',
  'boy_panic',
] as const;

export const ALLOWED_CG = ['cg_ending_1', 'cg_ending_2', 'cg_ending_3', 'cg_ending_4'] as const;

export const ALLOWED_SFX = [
  'sfx_phone',
  'sfx_click',
  'sfx_page',
  'sfx_heart',
  'sfx_door',
  'sfx_kettle',
  'sfx_rain',
] as const;

export const ALLOWED_BGM = ['bgm_daily', 'bgm_warm', 'bgm_tender', 'bgm_rain', 'bgm_ending'] as const;
