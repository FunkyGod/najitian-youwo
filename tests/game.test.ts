import { describe, expect, it } from 'vitest';
import type {
  ChoiceNode,
  EndingGateNode,
  EndingNode,
  GameState,
  SayNode,
  Story,
} from '../src/engine/types';
import {
  applyChoice,
  applyEffects,
  conditionMatches,
  createInitialState,
  enterNode,
  evaluateGate,
  evaluateGateNode,
  findEndingNode,
  initialStats,
  isEndingNode,
  isResumableNode,
  resolveNext,
  restoreState,
  serializeState,
  unlockEnding,
} from '../src/engine/game';
import { SAVE_VERSION } from '../src/engine/save';
import fallbackJson from '../src/story/fallback.json';

const fallback = fallbackJson as unknown as Story;
const gateNode = fallback.nodes.gate_final as EndingGateNode;

function makeStory(): Story {
  const say: SayNode = {
    chapter: 1,
    type: 'say',
    bg: 'bg_bedroom_boy',
    speaker: '旁白',
    portrait: null,
    text: '测试台词',
    next: 'c1',
  };
  const choice: ChoiceNode = {
    chapter: 1,
    type: 'choice',
    bg: 'bg_bedroom_boy',
    text: '测试选择',
    choices: [
      { text: 'A', next: 'gate', effects: { care: 6, trust: 4 }, flags: ['f_a', 'f_shared'], reply: '她笑了。' },
      { text: 'B', next: 'gate', effects: { care: -4, trust: -3 }, flags: ['f_b'] },
      { text: 'C', next: 'gate', reply: '   ' },
    ],
  };
  const gate: EndingGateNode = {
    chapter: 1,
    type: 'ending_gate',
    rules: [
      { if: { careMin: 70, trustMin: 60 }, next: 'end_gentle' },
      { if: { careMin: 50, trustMin: 40 }, next: 'end_sincere' },
      { if: { careMin: 30 }, next: 'end_learning' },
    ],
    default: 'end_chaos',
  };
  const endings: Record<string, EndingNode> = {
    end_gentle: { chapter: 1, type: 'ending', endingId: 'end_gentle', text: 'g', next: null },
    end_sincere: { chapter: 1, type: 'ending', endingId: 'end_sincere', text: 's', next: null },
    end_learning: { chapter: 1, type: 'ending', endingId: 'end_learning', text: 'l', next: null },
    end_chaos: { chapter: 1, type: 'ending', endingId: 'end_chaos', text: 'c', next: null },
  };
  return {
    meta: { title: '测试', start: 's1', chapters: [{ id: 1, title: '第一章' }] },
    stats: { care: { label: '关心值', initial: 0 }, trust: { label: '信任值', initial: 0 } },
    endings: {
      end_gentle: { title: 'g', cg: 'cg_ending_1', desc: 'g' },
      end_sincere: { title: 's', cg: 'cg_ending_2', desc: 's' },
      end_learning: { title: 'l', cg: 'cg_ending_3', desc: 'l' },
      end_chaos: { title: 'c', cg: 'cg_ending_4', desc: 'c' },
    },
    nodes: { s1: say, c1: choice, gate, ...endings },
  };
}

describe('ending_gate 判定：4 个结局边界', () => {
  const evaluate = (care: number, trust: number) =>
    evaluateGate({ care, trust }, gateNode.rules, gateNode.default);

  it('care≥70 且 trust≥60 → end_gentle', () => {
    expect(evaluate(70, 60)).toBe('end_gentle');
    expect(evaluate(100, 100)).toBe('end_gentle');
  });

  it('gentle 边界差 1 点落到 end_sincere', () => {
    expect(evaluate(69, 60)).toBe('end_sincere');
    expect(evaluate(70, 59)).toBe('end_sincere');
    expect(evaluate(69, 59)).toBe('end_sincere');
  });

  it('care≥50 且 trust≥40 → end_sincere', () => {
    expect(evaluate(50, 40)).toBe('end_sincere');
    expect(evaluate(55, 45)).toBe('end_sincere');
  });

  it('sincere 边界差 1 点落到 end_learning（care≥30）', () => {
    expect(evaluate(49, 40)).toBe('end_learning');
    expect(evaluate(50, 39)).toBe('end_learning');
    expect(evaluate(49, 39)).toBe('end_learning');
  });

  it('care≥30 即 end_learning，与 trust 无关', () => {
    expect(evaluate(30, 0)).toBe('end_learning');
    expect(evaluate(30, -20)).toBe('end_learning');
    expect(evaluate(30, 100)).toBe('end_learning');
  });

  it('其余 → end_chaos', () => {
    expect(evaluate(29, 100)).toBe('end_chaos');
    expect(evaluate(29, 0)).toBe('end_chaos');
    expect(evaluate(0, 0)).toBe('end_chaos');
    expect(evaluate(-10, -10)).toBe('end_chaos');
  });

  it('rules 按顺序取第一条满足项', () => {
    const rules = [
      { if: { careMin: 10 }, next: 'first' },
      { if: { careMin: 5 }, next: 'second' },
    ];
    expect(evaluateGate({ care: 10, trust: 0 }, rules, 'default')).toBe('first');
    expect(evaluateGate({ care: 7, trust: 0 }, rules, 'default')).toBe('second');
    expect(evaluateGate({ care: 1, trust: 0 }, rules, 'default')).toBe('default');
    expect(evaluateGate({ care: 1, trust: 0 }, [], 'fallback')).toBe('fallback');
  });

  it('条件支持 careMax / trustMax', () => {
    expect(conditionMatches({ careMax: 10 }, { care: 10, trust: 0 })).toBe(true);
    expect(conditionMatches({ careMax: 10 }, { care: 11, trust: 0 })).toBe(false);
    expect(conditionMatches({ trustMax: 5, careMin: 3 }, { care: 3, trust: 5 })).toBe(true);
    expect(conditionMatches({ trustMax: 5, careMin: 3 }, { care: 3, trust: 6 })).toBe(false);
    expect(conditionMatches(undefined, { care: 0, trust: 0 })).toBe(true);
  });

  it('evaluateGateNode 与 evaluateGate 一致', () => {
    expect(evaluateGateNode(gateNode, { care: 70, trust: 60 })).toBe('end_gentle');
    expect(evaluateGateNode(gateNode, { care: 0, trust: 0 })).toBe('end_chaos');
  });
});

describe('数值累加', () => {
  it('initialStats 读取 meta.stats.initial', () => {
    expect(initialStats(fallback)).toEqual({ care: 0, trust: 0 });
    const custom = makeStory();
    custom.stats.care.initial = 12;
    custom.stats.trust.initial = -3;
    expect(initialStats(custom)).toEqual({ care: 12, trust: -3 });
  });

  it('createInitialState 初始化数值 / flags / 解锁列表', () => {
    const state = createInitialState(fallback, ['end_chaos', 'end_chaos']);
    expect(state).toEqual({
      nodeId: fallback.meta.start,
      stats: { care: 0, trust: 0 },
      flags: [],
      unlockedEndings: ['end_chaos'],
    });
  });

  it('applyEffects 累加且不修改原对象', () => {
    const before = { care: 10, trust: 5 };
    const after = applyEffects(before, { care: 6, trust: -3 });
    expect(after).toEqual({ care: 16, trust: 2 });
    expect(before).toEqual({ care: 10, trust: 5 });
  });

  it('applyEffects 支持缺省字段 / 空 effects', () => {
    expect(applyEffects({ care: 1, trust: 2 }, { care: 4 })).toEqual({ care: 5, trust: 2 });
    expect(applyEffects({ care: 1, trust: 2 }, { trust: 3 })).toEqual({ care: 1, trust: 5 });
    expect(applyEffects({ care: 1, trust: 2 }, undefined)).toEqual({ care: 1, trust: 2 });
  });

  it('连续选择累加数值', () => {
    const story = makeStory();
    let state = createInitialState(story);
    state = enterNode(state, 'c1');
    const r1 = applyChoice(story, state, 'c1', 0);
    expect(r1.state.stats).toEqual({ care: 6, trust: 4 });
    // 模拟回到同一选择节点再选（验证纯累加）
    const r2 = applyChoice(story, r1.state, 'c1', 0);
    expect(r2.state.stats).toEqual({ care: 12, trust: 8 });
    expect(state.stats).toEqual({ care: 0, trust: 0 });
  });
});

describe('选择跳转与 flags / reply', () => {
  it('选择后跳转到 choice.next 并累加数值', () => {
    const story = makeStory();
    const state = enterNode(createInitialState(story), 'c1');
    const result = applyChoice(story, state, 'c1', 0);
    expect(result.next).toBe('gate');
    expect(result.state.nodeId).toBe('gate');
    expect(result.state.stats).toEqual({ care: 6, trust: 4 });
    expect(result.appliedEffects).toEqual({ care: 6, trust: 4 });
  });

  it('flags 去重写入', () => {
    const story = makeStory();
    let state: GameState = { ...enterNode(createInitialState(story), 'c1'), flags: ['f_shared'] };
    const result = applyChoice(story, state, 'c1', 0);
    expect(result.state.flags).toEqual(['f_shared', 'f_a']);
    expect(result.addedFlags).toEqual(['f_a']);
    expect(result.state.flags.filter((f) => f === 'f_shared')).toHaveLength(1);
    // 原状态不被修改
    expect(state.flags).toEqual(['f_shared']);
  });

  it('reply 为空或纯空白时视为无反馈', () => {
    const story = makeStory();
    const state = enterNode(createInitialState(story), 'c1');
    expect(applyChoice(story, state, 'c1', 0).reply).toBe('她笑了。');
    expect(applyChoice(story, state, 'c1', 1).reply).toBeUndefined();
    expect(applyChoice(story, state, 'c1', 2).reply).toBeUndefined();
  });

  it('负数 effects 正确扣减', () => {
    const story = makeStory();
    const state = enterNode(createInitialState(story), 'c1');
    const result = applyChoice(story, state, 'c1', 1);
    expect(result.state.stats).toEqual({ care: -4, trust: -3 });
    expect(result.choice.flags).toEqual(['f_b']);
  });

  it('非法索引 / 非 choice 节点抛错', () => {
    const story = makeStory();
    const state = enterNode(createInitialState(story), 'c1');
    expect(() => applyChoice(story, state, 'c1', 9)).toThrow();
    expect(() => applyChoice(story, state, 'c1', -1)).toThrow();
    expect(() => applyChoice(story, state, 's1', 0)).toThrow();
    expect(() => applyChoice(story, state, 'missing', 0)).toThrow();
  });
});

describe('节点推进 resolveNext', () => {
  const story = makeStory();

  it('say 节点返回 next', () => {
    expect(resolveNext(story, story.nodes.s1, { care: 0, trust: 0 })).toBe('c1');
  });

  it('choice 节点返回 null（必须由玩家选择）', () => {
    expect(resolveNext(story, story.nodes.c1, { care: 0, trust: 0 })).toBeNull();
  });

  it('ending_gate 按数值返回结局 id', () => {
    expect(resolveNext(story, story.nodes.gate, { care: 70, trust: 60 })).toBe('end_gentle');
    expect(resolveNext(story, story.nodes.gate, { care: 0, trust: 0 })).toBe('end_chaos');
  });

  it('ending 节点返回 null', () => {
    expect(resolveNext(story, story.nodes.end_gentle, { care: 99, trust: 99 })).toBeNull();
  });

  it('isEndingNode / findEndingNode', () => {
    expect(isEndingNode(story.nodes.end_gentle)).toBe(true);
    expect(isEndingNode(story.nodes.s1)).toBe(false);
    expect(findEndingNode(story, 'end_sincere')?.endingId).toBe('end_sincere');
    expect(findEndingNode(story, 'nope')).toBeUndefined();
  });

  it('isResumableNode：结局节点不可继续', () => {
    expect(isResumableNode(story, 's1')).toBe(true);
    expect(isResumableNode(story, 'end_gentle')).toBe(false);
    expect(isResumableNode(story, 'missing')).toBe(false);
    expect(isResumableNode(story, null)).toBe(false);
  });
});

describe('结局解锁与序列化', () => {
  it('unlockEnding 去重且不修改原状态', () => {
    const base = createInitialState(fallback);
    const once = unlockEnding(base, 'end_gentle');
    const twice = unlockEnding(once, 'end_gentle');
    expect(once.unlockedEndings).toEqual(['end_gentle']);
    expect(twice.unlockedEndings).toEqual(['end_gentle']);
    expect(twice).toBe(once);
    expect(base.unlockedEndings).toEqual([]);
    expect(unlockEnding(once, 'end_chaos').unlockedEndings).toEqual(['end_gentle', 'end_chaos']);
  });

  it('serializeState → restoreState 往返一致', () => {
    const state: GameState = {
      nodeId: 'ch1_03',
      stats: { care: 42, trust: 17 },
      flags: ['stayed'],
      unlockedEndings: ['end_chaos', 'end_learning'],
    };
    const save = serializeState(state, 1700000000000);
    expect(save).toEqual({
      version: SAVE_VERSION,
      nodeId: 'ch1_03',
      care: 42,
      trust: 17,
      flags: ['stayed'],
      unlockedEndings: ['end_chaos', 'end_learning'],
      ts: 1700000000000,
    });
    expect(restoreState(fallback, save)).toEqual(state);
  });

  it('restoreState 容错：节点不存在 / 空存档 / 过滤未知结局', () => {
    expect(restoreState(fallback, null)).toBeNull();
    expect(restoreState(fallback, undefined)).toBeNull();
    const base = serializeState(createInitialState(fallback), 1);
    expect(restoreState(fallback, { ...base, nodeId: 'not_exist' })).toBeNull();
    const restored = restoreState(fallback, {
      ...base,
      unlockedEndings: ['end_chaos', 'end_unknown', 'end_chaos'],
    });
    expect(restored?.unlockedEndings).toEqual(['end_chaos']);
  });
});

describe('fallback 样例：4 个结局全部可达', () => {
  function play(choiceIndexes: number[]): { ending: string; stats: { care: number; trust: number }; flags: string[] } {
    let state = createInitialState(fallback);
    let node = fallback.nodes[state.nodeId];
    let step = 0;
    let guard = 0;
    while (node && guard < 50) {
      guard += 1;
      if (node.type === 'ending') {
        return { ending: node.endingId, stats: state.stats, flags: state.flags };
      }
      if (node.type === 'ending_gate') {
        const nextId = evaluateGate(state.stats, node.rules, node.default);
        state = { ...state, nodeId: nextId };
        node = fallback.nodes[nextId];
        continue;
      }
      if (node.type === 'choice') {
        const index = choiceIndexes[step];
        if (index === undefined) throw new Error('选择路径不足');
        step += 1;
        const result = applyChoice(fallback, state, state.nodeId, index);
        state = result.state;
        node = fallback.nodes[state.nodeId];
        continue;
      }
      state = { ...state, nodeId: node.next };
      node = fallback.nodes[state.nodeId];
    }
    throw new Error('未到达结局');
  }

  it('认真照顾 + 再陪一会 → 满分男友', () => {
    const result = play([0, 0]);
    expect(result.ending).toBe('end_gentle');
    expect(result.stats).toEqual({ care: 75, trust: 65 });
    expect(result.flags).toEqual(['stayed']);
  });

  it('认真照顾 + 先歇歇 → 笨拙但真诚', () => {
    const result = play([0, 1]);
    expect(result.ending).toBe('end_sincere');
    expect(result.stats).toEqual({ care: 65, trust: 55 });
  });

  it('关心但不够细心 → 渐入佳境', () => {
    const result = play([2, 0]);
    expect(result.ending).toBe('end_learning');
    expect(result.stats).toEqual({ care: 35, trust: 5 });
  });

  it('敷衍 + 忘了照顾 → 手忙脚乱', () => {
    const result = play([2, 1]);
    expect(result.ending).toBe('end_chaos');
    expect(result.stats).toEqual({ care: 25, trust: -5 });
  });

  it('fallback 包含 gate_final 与 4 个结局节点', () => {
    expect(fallback.nodes.gate_final?.type).toBe('ending_gate');
    for (const id of ['end_gentle', 'end_sincere', 'end_learning', 'end_chaos']) {
      expect(findEndingNode(fallback, id)).toBeDefined();
    }
  });
});
