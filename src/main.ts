/**
 * 入口与状态机：title → chapter → story(say/choice) → ending → gallery。
 * 流程控制在这里，DOM 渲染在 ui/stage.ts，纯逻辑在 engine/。
 */
import './styles.css';
import fallbackStory from './story/fallback.json';
import type {
  ChapterMeta,
  ChoiceNode,
  EndingNode,
  GameState,
  SayNode,
  Story,
} from './engine/types';
import {
  applyChoice,
  createInitialState,
  evaluateGate,
  isResumableNode,
  restoreState,
  serializeState,
  unlockEnding,
  type ChoiceResult,
} from './engine/game';
import { loadSave, writeSave } from './engine/save';
import { AudioManager } from './ui/audio';
import { Stage } from './ui/stage';
import {
  TITLE_EXTRA_ENABLED,
  activateTitleExtra,
  getTitleExtraInfo,
} from './ui/extraFeature';

type Mode =
  | 'boot'
  | 'title'
  | 'chapter'
  | 'typing'
  | 'say'
  | 'choice'
  | 'transition'
  | 'reply-typing'
  | 'reply'
  | 'ending';

interface LoadedStory {
  story: Story;
  source: 'story' | 'fallback';
}

function isStory(value: unknown): value is Story {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<Story>;
  if (!s.meta || typeof s.meta !== 'object') return false;
  if (!s.nodes || typeof s.nodes !== 'object') return false;
  if (typeof s.meta.start !== 'string' || !(s.meta.start in s.nodes)) return false;
  if (!s.stats || !s.endings || !Array.isArray(s.meta.chapters)) return false;
  return true;
}

/** story.json 存在且合法则用它，否则回退到 fallback.json */
function loadStory(): LoadedStory {
  const modules = import.meta.glob('./story/*.json', { eager: true }) as Record<
    string,
    { default?: unknown }
  >;
  const entry = modules['./story/story.json'];
  if (entry && isStory(entry.default)) {
    return { story: entry.default, source: 'story' };
  }
  if (isStory(fallbackStory)) {
    return { story: fallbackStory as Story, source: 'fallback' };
  }
  throw new Error('没有可用的剧本数据（story.json / fallback.json 均不可用）');
}

class GameApp {
  private readonly story: Story;
  private readonly stage: Stage;
  private readonly audio = new AudioManager();
  private readonly chapterById = new Map<number, ChapterMeta>();
  private readonly chapterTitleById = new Map<number, string>();
  private readonly debug: boolean;

  private state: GameState;
  private mode: Mode = 'boot';
  private flowToken = 0;
  private lastChapter: number | null = null;
  private pendingNext: string | null = null;
  private autoTimer = 0;

  constructor(story: Story) {
    this.story = story;
    for (const chapter of story.meta.chapters ?? []) {
      this.chapterById.set(chapter.id, chapter);
      this.chapterTitleById.set(chapter.id, chapter.title);
    }
    this.debug = new URLSearchParams(window.location.search).get('debug') === '1';

    this.stage = new Stage(story, {
      onAdvance: () => this.handleAdvance(),
      onMenuRestart: () => this.startNewGame(),
      onMenuTitle: () => this.showTitle(),
    });
    this.stage.setDebug(this.debug);

    const save = loadSave();
    const restored = restoreState(story, save);
    this.state = createInitialState(story, restored?.unlockedEndings ?? save?.unlockedEndings ?? []);
    this.stage.updateStats(this.state.stats);
  }

  start(): void {
    window.addEventListener('pointerdown', this.handleFirstInteraction, { passive: true });
    window.addEventListener('keydown', this.handleFirstInteraction);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.audio.pause();
      else this.audio.resume();
    });
    window.addEventListener('blur', () => this.audio.pause());
    window.addEventListener('focus', () => this.audio.resume());
    this.showTitle();
  }

  private readonly handleFirstInteraction = (): void => {
    this.audio.unlock();
    window.removeEventListener('pointerdown', this.handleFirstInteraction);
    window.removeEventListener('keydown', this.handleFirstInteraction);
  };

  // ───────────────────────── 工具 ─────────────────────────

  private nextToken(): number {
    this.flowToken += 1;
    return this.flowToken;
  }

  private clearAutoTimer(): void {
    if (this.autoTimer) {
      window.clearTimeout(this.autoTimer);
      this.autoTimer = 0;
    }
  }

  private get reducedMotion(): boolean {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private persist(): void {
    writeSave(serializeState(this.state, Date.now()));
  }

  private chapterTitle(chapterId: number): string {
    return this.chapterTitleById.get(chapterId) ?? '';
  }

  private chapterLabel(chapterId: number, nodeId: string): string {
    const title = this.chapterTitle(chapterId);
    return this.debug ? `${title} · ${nodeId}` : title;
  }

  private applyAudio(node: { bgm?: string; sfx?: string }): void {
    if (node.bgm) this.audio.playBgm(node.bgm);
    if (node.sfx) this.audio.playSfx(node.sfx);
  }

  private openGallery(): void {
    this.stage.showGallery(this.state.unlockedEndings, () => this.stage.hideGallery());
  }

  // ───────────────────────── 标题页 ─────────────────────────

  private showTitle(): void {
    this.nextToken();
    this.clearAutoTimer();
    this.mode = 'title';
    this.pendingNext = null;
    this.lastChapter = null;

    this.stage.hideEnding();
    this.stage.hideGallery();
    this.stage.hideDialogue();
    this.stage.hideChoices();
    this.stage.showHud(false);
    this.stage.setChapterLabel('');
    this.stage.setPortrait(null);
    this.stage.setBackground('bg_title');
    this.audio.playBgm('bgm_warm');

    const save = loadSave();
    const restored = restoreState(this.story, save);
    if (restored) {
      // 标题页展示的解锁进度以存档为准
      this.state = { ...this.state, unlockedEndings: restored.unlockedEndings };
    }
    const canContinue = !!restored && isResumableNode(this.story, restored.nodeId);
    const unlocked = this.state.unlockedEndings;

    const extra = TITLE_EXTRA_ENABLED ? getTitleExtraInfo() : null;
    this.stage.showTitle(
      {
        canContinue,
        unlockedCount: unlocked.length,
        totalEndings: Object.keys(this.story.endings).length,
        ...(extra ? { extra } : {}),
      },
      {
        onStart: () => this.startNewGame(),
        onContinue: () => this.continueGame(),
        onGallery: () => this.openGallery(),
        ...(extra ? { onExtra: () => void this.handleTitleExtra() } : {}),
      },
    );
  }

  /** 可选附加入口：失败/取消/无 SDK 均只提示，不阻断主线。 */
  private async handleTitleExtra(): Promise<void> {
    const result = await activateTitleExtra();
    if (result.message) this.stage.showToast(result.message);
    if (result.changed && this.mode === 'title') this.showTitle();
  }

  private startNewGame(): void {
    this.stage.hideTitle();
    this.stage.hideGallery();
    this.stage.hideEnding();
    this.state = createInitialState(this.story, this.state.unlockedEndings);
    this.lastChapter = null;
    this.stage.updateStats(this.state.stats);
    this.audio.playBgm('bgm_daily');
    void this.enterNode(this.story.meta.start);
  }

  private continueGame(): void {
    const save = loadSave();
    const restored = restoreState(this.story, save);
    if (!restored || !isResumableNode(this.story, restored.nodeId)) {
      this.stage.showToast('存档已失效，将开始新游戏');
      this.startNewGame();
      return;
    }
    this.stage.hideTitle();
    this.stage.hideGallery();
    this.state = restored;
    this.lastChapter = null;
    this.stage.updateStats(this.state.stats);
    this.audio.playBgm('bgm_daily');
    void this.enterNode(restored.nodeId, { skipCard: true });
  }

  // ───────────────────────── 节点推进 ─────────────────────────

  private async enterNode(nodeId: string, opts: { skipCard?: boolean } = {}): Promise<void> {
    const node = this.story.nodes[nodeId];
    if (!node) {
      console.warn(`[story] 节点不存在: ${nodeId}`);
      this.showTitle();
      this.stage.showToast('剧情节点缺失，已返回标题');
      return;
    }
    const token = this.nextToken();
    this.clearAutoTimer();
    this.pendingNext = null;

    // 每次进入新节点自动存档
    this.state = { ...this.state, nodeId };
    this.persist();
    this.stage.updateStats(this.state.stats, this.debug ? nodeId : undefined);

    // 结局判定节点：静默计算后直接进入对应结局
    if (node.type === 'ending_gate') {
      if (!opts.skipCard) {
        await this.maybeShowChapterCard(node.chapter, token);
        if (token !== this.flowToken) return;
      }
      const nextId = evaluateGate(this.state.stats, node.rules, node.default);
      await this.enterNode(nextId, { skipCard: true });
      return;
    }

    this.stage.hideEnding();
    this.stage.hideTitle();
    this.stage.hideGallery();
    this.stage.setChapterLabel(this.chapterLabel(node.chapter, nodeId));
    this.stage.setBackground(node.bg ?? null);
    this.stage.setPortrait(null);

    if (!opts.skipCard) {
      await this.maybeShowChapterCard(node.chapter, token);
      if (token !== this.flowToken) return;
    } else {
      this.lastChapter = node.chapter;
    }

    this.stage.showHud(true);
    this.stage.setPortrait(node.portrait ?? null, node.speaker ?? '');

    if (node.type === 'ending') {
      this.enterEnding(node);
      return;
    }

    this.applyAudio(node);
    await this.presentNode(node, nodeId, token);
  }

  private async maybeShowChapterCard(chapterId: number, token: number): Promise<void> {
    if (this.lastChapter === chapterId) return;
    this.lastChapter = chapterId;
    const chapter = this.chapterById.get(chapterId);
    if (!chapter) return;
    this.mode = 'chapter';
    this.stage.setPortrait(null);
    await this.stage.showChapterCard(chapter);
    if (token !== this.flowToken) return;
  }

  private async presentNode(node: SayNode | ChoiceNode, nodeId: string, token: number): Promise<void> {
    this.stage.hideChoices();
    this.stage.showNextIndicator(false);

    this.mode = 'typing';
    await this.stage.typeDialogue(node.speaker ?? null, node.text ?? '');
    if (token !== this.flowToken) return;

    if (node.type === 'choice') {
      this.mode = 'choice';
      this.stage.showChoices(node.choices, (index) => this.handleChoice(node, nodeId, index));
      return;
    }

    this.mode = 'say';
    this.pendingNext = node.next;
    this.stage.showNextIndicator(true);

    if (typeof node.wait === 'number' && node.wait > 0) {
      this.autoTimer = window.setTimeout(() => {
        this.autoTimer = 0;
        if (token === this.flowToken && this.mode === 'say' && this.pendingNext) {
          void this.enterNode(this.pendingNext);
        }
      }, node.wait);
    }
  }

  private handleAdvance(): void {
    if (this.mode === 'typing' || this.mode === 'reply-typing') {
      this.stage.skipTyping();
      return;
    }
    if (this.mode === 'say' || this.mode === 'reply') {
      const next = this.pendingNext;
      if (!next) return;
      this.clearAutoTimer();
      void this.enterNode(next);
    }
  }

  private handleChoice(node: ChoiceNode, nodeId: string, index: number): void {
    if (this.mode !== 'choice') return;
    const token = this.nextToken();
    this.mode = 'transition';
    this.stage.lockChoices(index);

    let result: ChoiceResult;
    try {
      result = applyChoice(this.story, this.state, nodeId, index);
    } catch (error) {
      console.warn('[story] 选项应用失败', error);
      this.stage.showToast('选项数据异常');
      this.mode = 'choice';
      return;
    }

    this.state = result.state;
    this.stage.updateStats(this.state.stats, this.debug ? nodeId : undefined);

    const delay = this.reducedMotion ? 0 : 260;
    window.setTimeout(() => {
      if (token !== this.flowToken) return;
      void this.runChoiceFollowUp(node, result, token);
    }, delay);
  }

  private async runChoiceFollowUp(node: ChoiceNode, result: ChoiceResult, token: number): Promise<void> {
    this.stage.hideChoices();

    if (result.reply) {
      this.mode = 'reply-typing';
      this.pendingNext = result.next;
      this.stage.setPortrait(node.portrait ?? null, node.speaker ?? '');
      await this.stage.typeDialogue(null, result.reply);
      if (token !== this.flowToken) return;
      this.mode = 'reply';
      this.stage.showNextIndicator(true);
      return;
    }

    await this.enterNode(result.next);
  }

  private enterEnding(node: EndingNode): void {
    this.nextToken();
    this.clearAutoTimer();
    this.pendingNext = null;
    this.mode = 'ending';

    this.state = unlockEnding(this.state, node.endingId);
    this.persist();
    this.stage.updateStats(this.state.stats, this.debug ? node.endingId : undefined);

    const ending = this.story.endings[node.endingId];
    if (!ending) {
      console.warn(`[story] 结局定义缺失: ${node.endingId}`);
      this.stage.showToast('结局数据缺失');
      return;
    }

    this.stage.hideDialogue();
    this.stage.hideChoices();
    this.stage.showHud(false);
    this.audio.playBgm('bgm_ending');

    const unlockedCount = this.state.unlockedEndings.length;
    const total = Object.keys(this.story.endings).length;
    this.stage.showEnding(node.endingId, ending, this.state.stats, unlockedCount, total, {
      onReplay: () => this.startNewGame(),
      onTitle: () => this.showTitle(),
      onGallery: () => this.openGallery(),
    }, node.text);
  }
}

function boot(): void {
  const { story, source } = loadStory();
  if (source === 'fallback') {
    console.info('[story] 未找到 src/story/story.json，当前使用 fallback.json 最小样例');
  }
  const app = new GameApp(story);
  app.start();
}

boot();
