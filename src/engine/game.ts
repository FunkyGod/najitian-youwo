/**
 * 纯逻辑层：数值累加、flags、选择跳转、ending_gate 判定、状态序列化。
 * 不依赖 DOM，可在 Node / vitest 中直接测试。
 */
import type {
  Choice,
  ChoiceNode,
  Condition,
  Effects,
  EndingGateNode,
  EndingNode,
  GameState,
  GateRule,
  Stats,
  Story,
  StoryNode,
} from './types';
import { SAVE_VERSION, type SaveData } from './save';

/** 按 meta.stats 初始化数值 */
export function initialStats(story: Story): Stats {
  return {
    care: numberOr(story.stats?.care?.initial, 0),
    trust: numberOr(story.stats?.trust?.initial, 0),
  };
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** 新建一局（保留已解锁的结局） */
export function createInitialState(story: Story, unlockedEndings: string[] = []): GameState {
  return {
    nodeId: story.meta.start,
    stats: initialStats(story),
    flags: [],
    unlockedEndings: uniqueStrings(unlockedEndings),
  };
}

/** 数值累加（纯函数，返回新对象） */
export function applyEffects(stats: Stats, effects?: Effects): Stats {
  if (!effects) return { ...stats };
  return {
    care: stats.care + numberOr(effects.care, 0),
    trust: stats.trust + numberOr(effects.trust, 0),
  };
}

/** 判断条件是否满足（未写的字段不限制） */
export function conditionMatches(cond: Condition | undefined, stats: Stats): boolean {
  if (!cond) return true;
  if (typeof cond.careMin === 'number' && stats.care < cond.careMin) return false;
  if (typeof cond.careMax === 'number' && stats.care > cond.careMax) return false;
  if (typeof cond.trustMin === 'number' && stats.trust < cond.trustMin) return false;
  if (typeof cond.trustMax === 'number' && stats.trust > cond.trustMax) return false;
  return true;
}

/** 按 rules 顺序取第一条满足的 next，否则返回 default */
export function evaluateGate(stats: Stats, rules: GateRule[], defaultNext: string): string {
  for (const rule of rules ?? []) {
    if (rule && conditionMatches(rule.if, stats)) return rule.next;
  }
  return defaultNext;
}

/** 判定 ending_gate 节点（带类型守卫的便捷封装） */
export function evaluateGateNode(node: EndingGateNode, stats: Stats): string {
  return evaluateGate(stats, node.rules, node.default);
}

/**
 * 解析非选择节点的下一个节点 id：
 * - say → next
 * - ending_gate → 按数值判定
 * - ending → null
 * - choice → null（必须由玩家选择）
 */
export function resolveNext(_story: Story, node: StoryNode, stats: Stats): string | null {
  switch (node.type) {
    case 'say':
      return node.next ?? null;
    case 'ending_gate':
      return evaluateGate(stats, node.rules, node.default);
    case 'choice':
      return null;
    case 'ending':
      return null;
    default:
      return null;
  }
}

export interface ChoiceResult {
  state: GameState;
  choice: Choice;
  next: string;
  reply?: string;
  appliedEffects: Required<Effects>;
  addedFlags: string[];
}

/**
 * 应用一次选择：累加数值、写入 flags、跳转到 choice.next。
 * 无效的选择索引会抛出错误（调用方应保证 index 合法）。
 */
export function applyChoice(story: Story, state: GameState, nodeId: string, choiceIndex: number): ChoiceResult {
  const node = story.nodes[nodeId];
  if (!node || node.type !== 'choice') {
    throw new Error(`节点 ${nodeId} 不是 choice 节点`);
  }
  const choiceNode = node as ChoiceNode;
  const choice = choiceNode.choices[choiceIndex];
  if (!choice) {
    throw new Error(`节点 ${nodeId} 不存在选项 #${choiceIndex}`);
  }
  const before = state.stats;
  const stats = applyEffects(before, choice.effects);
  const appliedEffects: Required<Effects> = {
    care: stats.care - before.care,
    trust: stats.trust - before.trust,
  };
  const addedFlags: string[] = [];
  let flags = state.flags;
  for (const flag of choice.flags ?? []) {
    if (typeof flag === 'string' && flag.length > 0 && !flags.includes(flag)) {
      if (flags === state.flags) flags = [...state.flags];
      flags.push(flag);
      addedFlags.push(flag);
    }
  }
  const nextState: GameState = {
    ...state,
    nodeId: choice.next,
    stats,
    flags: flags === state.flags ? [...state.flags] : flags,
  };
  const reply = typeof choice.reply === 'string' && choice.reply.trim().length > 0 ? choice.reply : undefined;
  return { state: nextState, choice, next: choice.next, reply, appliedEffects, addedFlags };
}

/** 切换到指定节点（不改变数值 / flags） */
export function enterNode(state: GameState, nodeId: string): GameState {
  return { ...state, nodeId };
}

/** 解锁一个结局（去重） */
export function unlockEnding(state: GameState, endingId: string): GameState {
  if (state.unlockedEndings.includes(endingId)) return state;
  return { ...state, unlockedEndings: [...state.unlockedEndings, endingId] };
}

export function isEndingNode(node: StoryNode | undefined): node is EndingNode {
  return !!node && node.type === 'ending';
}

export function findEndingNode(story: Story, endingId: string): EndingNode | undefined {
  for (const node of Object.values(story.nodes)) {
    if (node.type === 'ending' && node.endingId === endingId) return node;
  }
  return undefined;
}

/** 当前节点是否可继续（存在、且不是结局节点） */
export function isResumableNode(story: Story, nodeId: string | null | undefined): boolean {
  if (!nodeId) return false;
  const node = story.nodes[nodeId];
  return !!node && node.type !== 'ending';
}

/** 运行时状态 → 存档数据 */
export function serializeState(state: GameState, ts: number = Date.now()): SaveData {
  return {
    version: SAVE_VERSION,
    nodeId: state.nodeId,
    care: state.stats.care,
    trust: state.stats.trust,
    flags: [...state.flags],
    unlockedEndings: [...state.unlockedEndings],
    ts,
  };
}

/**
 * 存档数据 → 运行时状态（带容错）：
 * 存档节点在当前剧本中不存在时返回 null；未知结局 id 会被过滤。
 */
export function restoreState(story: Story, save: SaveData | null | undefined): GameState | null {
  if (!save) return null;
  if (typeof save.nodeId !== 'string' || !story.nodes[save.nodeId]) return null;
  const knownEndings = new Set(Object.keys(story.endings ?? {}));
  return {
    nodeId: save.nodeId,
    stats: { care: save.care, trust: save.trust },
    flags: uniqueStrings(save.flags ?? []),
    unlockedEndings: uniqueStrings(save.unlockedEndings ?? []).filter((id) => knownEndings.has(id)),
  };
}

export function uniqueStrings(list: readonly unknown[]): string[] {
  const out: string[] = [];
  for (const item of list) {
    if (typeof item === 'string' && item.length > 0 && !out.includes(item)) out.push(item);
  }
  return out;
}
