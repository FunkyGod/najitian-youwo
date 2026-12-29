/**
 * 舞台 DOM 渲染层：背景 crossfade、立绘淡入、对话框、选项、数值面板、
 * 章节标题卡、标题页、结局层、结局图鉴、菜单、Toast。
 * 只负责“怎么显示”，流程控制全部在 main.ts。
 */
import type { ChapterMeta, Choice, EndingMeta, Stats, Story } from '../engine/types';
import { ENDING_ORDER } from '../engine/types';
import { Typewriter } from './typewriter';

const BASE = import.meta.env.BASE_URL || './';

declare const __IMG_EXT__: string | undefined;

/** 适配包可通过构建期 __IMG_EXT__='webp' 或 window.__IMG_EXT__='webp' 切换为 WebP 图片资源（默认保持 jpg/png） */
function imageExt(fallback: string): string {
  if (typeof __IMG_EXT__ === 'string' && __IMG_EXT__) return __IMG_EXT__;
  const override = typeof window !== 'undefined' ? (window as unknown as { __IMG_EXT__?: string }).__IMG_EXT__ : undefined;
  return override || fallback;
}

export const PLACEHOLDER_URL = `${BASE}assets/placeholder.${imageExt('jpg')}`;

export function assetUrl(kind: 'bg' | 'char' | 'cg' | 'audio', key: string, ext: string): string {
  const finalExt = kind === 'audio' ? ext : imageExt(ext);
  return `${BASE}assets/${kind}/${key}.${finalExt}`;
}

function byId<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`缺少 DOM 元素 #${id}`);
  return node as T;
}

function create<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeButton(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const btn = create('button', className, label);
  btn.type = 'button';
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return btn;
}

export interface StageHandlers {
  onAdvance: () => void;
  onMenuRestart: () => void;
  onMenuTitle: () => void;
}

export interface TitleInfo {
  canContinue: boolean;
  unlockedCount: number;
  totalEndings: number;
  /** 可选附加入口（默认构建为空） */
  extra?: { label: string; note?: string };
}

export interface TitleHandlers {
  onStart: () => void;
  onContinue: () => void;
  onGallery: () => void;
  onExtra?: () => void;
}

export interface EndingHandlers {
  onReplay: () => void;
  onTitle: () => void;
  onGallery: () => void;
}

export class Stage {
  private readonly root: HTMLElement;
  private readonly story: Story;
  private readonly handlers: StageHandlers;

  // 背景
  private readonly bgLayers: [HTMLDivElement, HTMLDivElement];
  private readonly bgLoadingEl: HTMLDivElement;
  private bgIndex = 0;
  private bgCurrentKey: string | null = null;
  private bgToken = 0;
  private hasBg = false;
  private readonly imageCache = new Map<string, Promise<boolean>>();

  // 立绘
  private readonly portraitImg: HTMLImageElement;
  private portraitKey: string | null = null;
  private portraitToken = 0;

  // 对话框 / 选项
  private readonly dialogueEl: HTMLElement;
  private readonly speakerEl: HTMLElement;
  private readonly textEl: HTMLElement;
  private readonly nextEl: HTMLElement;
  private readonly choicesEl: HTMLElement;
  private readonly typewriter = new Typewriter({ speed: 22, punctuationPause: 2.4 });

  // HUD / 数值
  private readonly hudEl: HTMLElement;
  private readonly chapterLabelEl: HTMLElement;
  private readonly statsPanelEl: HTMLElement;
  private readonly statCareLabel: HTMLElement;
  private readonly statTrustLabel: HTMLElement;
  private readonly statCareValue: HTMLElement;
  private readonly statTrustValue: HTMLElement;
  private readonly statCareFill: HTMLElement;
  private readonly statTrustFill: HTMLElement;
  private readonly debugNodeEl: HTMLElement;
  private statsVisible = false;
  private debug = false;

  // 章节卡
  private readonly chapterCardEl: HTMLElement;
  private readonly chapterCardEyebrow: HTMLElement;
  private readonly chapterCardTitle: HTMLElement;
  private readonly chapterCardSubtitle: HTMLElement;

  // 覆盖层
  private readonly endingEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly galleryEl: HTMLElement;
  private readonly menuSheetEl: HTMLElement;
  private readonly menuBtn: HTMLButtonElement;
  private readonly toastEl: HTMLElement;
  private toastTimer = 0;
  private endingToken = 0;

  constructor(story: Story, handlers: StageHandlers) {
    this.story = story;
    this.handlers = handlers;
    this.root = byId<HTMLElement>('stage');

    const bgA = byId<HTMLDivElement>('bg-a');
    const bgB = byId<HTMLDivElement>('bg-b');
    this.bgLayers = [bgA, bgB];
    this.bgLoadingEl = byId<HTMLDivElement>('bg-loading');

    this.portraitImg = byId<HTMLImageElement>('portrait');

    this.dialogueEl = byId<HTMLElement>('dialogue');
    this.speakerEl = byId<HTMLElement>('speaker');
    this.textEl = byId<HTMLElement>('dialogue-text');
    this.nextEl = byId<HTMLElement>('next-indicator');
    this.choicesEl = byId<HTMLElement>('choices');

    this.hudEl = byId<HTMLElement>('hud');
    this.chapterLabelEl = byId<HTMLElement>('chapter-label');
    this.statsPanelEl = byId<HTMLElement>('stats-panel');
    this.statCareLabel = byId<HTMLElement>('stat-care-label');
    this.statTrustLabel = byId<HTMLElement>('stat-trust-label');
    this.statCareValue = byId<HTMLElement>('stat-care-value');
    this.statTrustValue = byId<HTMLElement>('stat-trust-value');
    this.statCareFill = byId<HTMLElement>('stat-care-fill');
    this.statTrustFill = byId<HTMLElement>('stat-trust-fill');
    this.debugNodeEl = create('div', 'stats__node', '');
    this.debugNodeEl.hidden = true;
    this.statsPanelEl.appendChild(this.debugNodeEl);

    this.chapterCardEl = byId<HTMLElement>('chapter-card');
    this.chapterCardEyebrow = byId<HTMLElement>('chapter-card-eyebrow');
    this.chapterCardTitle = byId<HTMLElement>('chapter-card-title');
    this.chapterCardSubtitle = byId<HTMLElement>('chapter-card-subtitle');

    this.endingEl = byId<HTMLElement>('ending-layer');
    this.titleEl = byId<HTMLElement>('title-screen');
    this.galleryEl = byId<HTMLElement>('gallery-screen');
    this.menuSheetEl = byId<HTMLElement>('menu-sheet');
    this.menuBtn = byId<HTMLButtonElement>('menu-btn');
    this.toastEl = byId<HTMLElement>('toast');

    this.statCareLabel.textContent = story.stats.care.label;
    this.statTrustLabel.textContent = story.stats.trust.label;

    this.bindEvents();
    this.renderMenu();
  }

  private get reducedMotion(): boolean {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private bindEvents(): void {
    // 点击舞台任意处推进（排除交互控件与覆盖层）
    this.root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest(
          'button, .choices, .title-screen, .ending-layer, .gallery-screen, .menu-sheet, .chapter-card',
        )
      ) {
        return;
      }
      this.handlers.onAdvance();
    });

    // 键盘：空格 / 回车推进，Esc 关闭菜单
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!this.menuSheetEl.hidden) this.closeMenu();
        return;
      }
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, input, textarea, select, a')) return;
      if (!this.menuSheetEl.hidden) return;
      e.preventDefault();
      this.handlers.onAdvance();
    });

    this.menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openMenu();
    });

    this.menuSheetEl.addEventListener('click', (e) => {
      if (e.target === this.menuSheetEl) this.closeMenu();
    });
  }

  // ───────────────────────── 图片加载 ─────────────────────────

  private preload(url: string): Promise<boolean> {
    let pending = this.imageCache.get(url);
    if (!pending) {
      pending = new Promise<boolean>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
        img.src = url;
      });
      this.imageCache.set(url, pending);
    }
    return pending;
  }

  private async loadImageUrl(url: string): Promise<string> {
    const ok = await this.preload(url);
    if (ok) return url;
    if (url !== PLACEHOLDER_URL) await this.preload(PLACEHOLDER_URL);
    return PLACEHOLDER_URL;
  }

  // ───────────────────────── 背景 ─────────────────────────

  /** 切换背景（400ms crossfade）；资源缺失回退 placeholder */
  setBackground(key: string | null | undefined): void {
    const targetKey = key ?? null;
    if (targetKey === this.bgCurrentKey && this.hasBg) return;
    this.bgCurrentKey = targetKey;
    const token = ++this.bgToken;
    const url = targetKey ? assetUrl('bg', targetKey, 'jpg') : PLACEHOLDER_URL;
    if (!this.hasBg) this.bgLoadingEl.classList.add('visible');
    void this.applyBackground(url, token);
  }

  private async applyBackground(url: string, token: number): Promise<void> {
    const finalUrl = await this.loadImageUrl(url);
    if (token !== this.bgToken) return;
    this.bgLoadingEl.classList.remove('visible');
    this.hasBg = true;
    const next = this.bgLayers[1 - this.bgIndex];
    const prev = this.bgLayers[this.bgIndex];
    next.style.backgroundImage = `url("${finalUrl}")`;
    // 强制重排，保证 opacity 过渡从 0 开始
    void next.offsetWidth;
    next.classList.add('active');
    prev.classList.remove('active');
    this.bgIndex = 1 - this.bgIndex;
  }

  // ───────────────────────── 立绘 ─────────────────────────

  /** 设置立绘；key 为 null 隐藏；加载失败自动隐藏 */
  setPortrait(key: string | null | undefined, alt = ''): void {
    const targetKey = key ?? null;
    if (targetKey === this.portraitKey) return;
    this.portraitKey = targetKey;
    const token = ++this.portraitToken;
    this.portraitImg.classList.remove('visible');
    if (!targetKey) {
      this.portraitImg.onload = null;
      this.portraitImg.onerror = null;
      this.portraitImg.removeAttribute('src');
      this.portraitImg.alt = '';
      return;
    }
    this.portraitImg.alt = alt || targetKey;
    this.portraitImg.onload = () => {
      if (token === this.portraitToken) this.portraitImg.classList.add('visible');
    };
    this.portraitImg.onerror = () => {
      if (token === this.portraitToken) this.portraitImg.classList.remove('visible');
    };
    this.portraitImg.src = assetUrl('char', targetKey, 'png');
  }

  // ───────────────────────── 对话框 / 选项 ─────────────────────────

  get isTyping(): boolean {
    return this.typewriter.isTyping;
  }

  /** 显示并逐字打出对白；返回的 Promise 在全文显示（或 skip）后 resolve */
  async typeDialogue(speaker: string | null, text: string): Promise<void> {
    this.dialogueEl.classList.remove('hidden');
    const isNarration = !speaker || speaker === '旁白';
    this.speakerEl.textContent = isNarration ? '' : (speaker as string);
    this.showNextIndicator(false);
    await this.typewriter.start(this.textEl, text, { instant: this.reducedMotion });
  }

  skipTyping(): void {
    this.typewriter.skip();
  }

  hideDialogue(): void {
    this.typewriter.cancel();
    this.dialogueEl.classList.add('hidden');
    this.showNextIndicator(false);
  }

  showNextIndicator(show: boolean): void {
    this.nextEl.classList.toggle('visible', show);
  }

  showChoices(choices: Choice[], onSelect: (index: number) => void): void {
    this.choicesEl.innerHTML = '';
    this.choicesEl.hidden = false;
    choices.forEach((choice, index) => {
      const btn = create('button', 'choice-btn', choice.text);
      btn.type = 'button';
      btn.dataset.index = String(index);
      btn.style.animationDelay = this.reducedMotion ? '0ms' : `${index * 70}ms`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelect(index);
      });
      this.choicesEl.appendChild(btn);
    });
    this.showNextIndicator(false);
  }

  lockChoices(selectedIndex: number): void {
    const buttons = Array.from(this.choicesEl.querySelectorAll<HTMLButtonElement>('.choice-btn'));
    buttons.forEach((btn, index) => {
      btn.disabled = true;
      btn.classList.add(index === selectedIndex ? 'selected' : 'dim');
    });
  }

  hideChoices(): void {
    this.choicesEl.hidden = true;
    this.choicesEl.innerHTML = '';
  }

  // ───────────────────────── 章节标题卡 ─────────────────────────

  showChapterCard(chapter: ChapterMeta): Promise<void> {
    this.hideDialogue();
    this.hideChoices();
    this.showHud(false);

    this.chapterCardEyebrow.textContent = `CHAPTER ${String(chapter.id).padStart(2, '0')}`;
    this.chapterCardTitle.textContent = chapter.title;
    this.chapterCardSubtitle.textContent = chapter.subtitle ?? '';

    const card = this.chapterCardEl;
    return new Promise<void>((resolve) => {
      let finished = false;
      let timer = 0;
      const finish = () => {
        if (finished) return;
        finished = true;
        window.clearTimeout(timer);
        card.removeEventListener('click', finish);
        card.classList.remove('visible');
        const delay = this.reducedMotion ? 0 : 420;
        window.setTimeout(() => {
          card.hidden = true;
          resolve();
        }, delay);
      };
      card.hidden = false;
      void card.offsetWidth;
      card.classList.add('visible');
      card.addEventListener('click', finish);
      timer = window.setTimeout(finish, this.reducedMotion ? 1400 : 2600);
    });
  }

  // ───────────────────────── HUD / 数值 / 菜单 ─────────────────────────

  showHud(show: boolean): void {
    this.hudEl.hidden = !show;
    this.refreshStatsVisibility();
  }

  setChapterLabel(text: string): void {
    this.chapterLabelEl.textContent = text;
  }

  setDebug(debug: boolean): void {
    this.debug = debug;
    this.debugNodeEl.hidden = !debug;
    this.refreshStatsVisibility();
  }

  setStatsVisible(visible: boolean): void {
    this.statsVisible = visible;
    this.refreshStatsVisibility();
    this.renderMenu();
  }

  private refreshStatsVisibility(): void {
    const show = !this.hudEl.hidden && (this.statsVisible || this.debug);
    this.statsPanelEl.hidden = !show;
  }

  updateStats(stats: Stats, nodeId?: string): void {
    const care = Math.round(stats.care);
    const trust = Math.round(stats.trust);
    this.statCareValue.textContent = String(care);
    this.statTrustValue.textContent = String(trust);
    this.statCareFill.style.width = `${Math.max(0, Math.min(100, care))}%`;
    this.statTrustFill.style.width = `${Math.max(0, Math.min(100, trust))}%`;
    if (nodeId !== undefined) this.debugNodeEl.textContent = `节点：${nodeId}`;
  }

  openMenu(): void {
    this.renderMenu();
    this.menuSheetEl.hidden = false;
  }

  closeMenu(): void {
    this.menuSheetEl.hidden = true;
  }

  private renderMenu(): void {
    const panel = create('div', 'menu-sheet__panel');
    panel.appendChild(create('div', 'menu-sheet__title', '菜单'));

    panel.appendChild(
      makeButton(this.statsVisible ? '隐藏数值' : '显示数值', 'btn btn--ghost btn--block', () => {
        this.setStatsVisible(!this.statsVisible);
      }),
    );
    panel.appendChild(
      makeButton('重新开始', 'btn btn--ghost btn--block', () => {
        this.closeMenu();
        this.handlers.onMenuRestart();
      }),
    );
    panel.appendChild(
      makeButton('返回标题', 'btn btn--ghost btn--block', () => {
        this.closeMenu();
        this.handlers.onMenuTitle();
      }),
    );
    panel.appendChild(
      makeButton('继续故事', 'btn btn--primary btn--block', () => {
        this.closeMenu();
      }),
    );

    this.menuSheetEl.innerHTML = '';
    this.menuSheetEl.appendChild(panel);
  }

  // ───────────────────────── 标题页 ─────────────────────────

  showTitle(info: TitleInfo, handlers: TitleHandlers): void {
    this.hideEnding();
    this.hideGallery();
    this.hideDialogue();
    this.hideChoices();
    this.showHud(false);
    this.closeMenu();

    const meta = this.story.meta;
    this.titleEl.innerHTML = '';

    const top = create('div', 'title-screen__top');
    top.appendChild(create('div', 'title-screen__eyebrow', 'A LITTLE STORY ABOUT CARE'));
    top.appendChild(create('h1', 'title-screen__title', meta.title));
    if (meta.subtitle) top.appendChild(create('p', 'title-screen__subtitle', meta.subtitle));
    const ornament = create('div', 'title-screen__ornament');
    ornament.appendChild(create('span', 'title-screen__ornament-line'));
    ornament.appendChild(create('span', 'title-screen__ornament-heart', '♥'));
    ornament.appendChild(create('span', 'title-screen__ornament-line'));
    top.appendChild(ornament);

    const bottom = create('div', 'title-screen__bottom');
    bottom.appendChild(
      create('p', 'title-screen__tagline', '在她最需要的那几天，学着好好照顾一个人。'),
    );
    const actions = create('div', 'title-screen__actions');
    actions.appendChild(makeButton('开始游戏', 'btn btn--primary btn--block', handlers.onStart));
    if (info.canContinue) {
      actions.appendChild(makeButton('继续游戏', 'btn btn--ghost btn--block', handlers.onContinue));
    }
    actions.appendChild(makeButton('结局图鉴', 'btn btn--ghost btn--block', handlers.onGallery));
    if (info.extra && handlers.onExtra) {
      actions.appendChild(
        makeButton(info.extra.label, 'btn btn--ghost btn--block title-screen__extra-btn', handlers.onExtra),
      );
    }
    bottom.appendChild(actions);
    if (info.extra?.note) {
      bottom.appendChild(create('p', 'title-screen__extra-note', info.extra.note));
    }
    bottom.appendChild(
      create(
        'div',
        'title-screen__footer',
        `已解锁结局 ${info.unlockedCount} / ${info.totalEndings} · 建议竖屏体验`,
      ),
    );

    this.titleEl.appendChild(top);
    this.titleEl.appendChild(bottom);
    this.titleEl.hidden = false;
    this.titleEl.scrollTop = 0;
  }

  hideTitle(): void {
    this.titleEl.hidden = true;
  }

  // ───────────────────────── 结局层 ─────────────────────────

  showEnding(
    endingId: string,
    ending: EndingMeta,
    stats: Stats,
    unlockedCount: number,
    total: number,
    handlers: EndingHandlers,
    closingText?: string,
  ): void {
    this.hideTitle();
    this.hideGallery();
    this.hideDialogue();
    this.hideChoices();
    this.showHud(false);
    this.closeMenu();

    const token = ++this.endingToken;
    this.endingEl.innerHTML = '';

    const cg = create('div', 'ending-layer__cg');
    this.endingEl.appendChild(cg);
    void this.loadImageUrl(assetUrl('cg', ending.cg, 'jpg')).then((url) => {
      if (token !== this.endingToken) return;
      cg.style.backgroundImage = `url("${url}")`;
    });
    this.endingEl.appendChild(create('div', 'ending-layer__scrim'));

    const content = create('div', 'ending-layer__content');
    content.appendChild(create('div', 'ending-layer__eyebrow', `ENDING · ${unlockedCount} / ${total}`));
    content.appendChild(create('h2', 'ending-layer__title', ending.title));
    content.appendChild(create('p', 'ending-layer__desc', ending.desc));
    if (closingText && closingText.trim()) {
      content.appendChild(create('p', 'ending-layer__quote', closingText.trim()));
    }

    const statsRow = create('div', 'ending-layer__stats');
    const careBox = create('div', 'ending-stat');
    careBox.appendChild(create('span', 'ending-stat__label', this.story.stats.care.label));
    careBox.appendChild(create('strong', 'ending-stat__value', String(Math.round(stats.care))));
    const trustBox = create('div', 'ending-stat');
    trustBox.appendChild(create('span', 'ending-stat__label', this.story.stats.trust.label));
    trustBox.appendChild(create('strong', 'ending-stat__value', String(Math.round(stats.trust))));
    statsRow.appendChild(careBox);
    statsRow.appendChild(trustBox);
    content.appendChild(statsRow);

    const actions = create('div', 'ending-layer__actions');
    actions.appendChild(makeButton('再玩一次', 'btn btn--primary btn--block', handlers.onReplay));
    const row = create('div', 'ending-layer__row');
    row.appendChild(makeButton('返回标题', 'btn btn--ghost', handlers.onTitle));
    row.appendChild(makeButton('查看图鉴', 'btn btn--ghost', handlers.onGallery));
    actions.appendChild(row);
    content.appendChild(actions);

    this.endingEl.appendChild(content);
    this.endingEl.dataset.endingId = endingId;
    this.endingEl.hidden = false;
    this.endingEl.scrollTop = 0;
  }

  hideEnding(): void {
    this.endingToken += 1;
    this.endingEl.hidden = true;
    this.endingEl.innerHTML = '';
    delete this.endingEl.dataset.endingId;
  }

  // ───────────────────────── 结局图鉴 ─────────────────────────

  showGallery(unlocked: string[], onClose: () => void): void {
    this.galleryEl.innerHTML = '';
    const unlockedSet = new Set(unlocked);
    const endingIds = Object.keys(this.story.endings ?? {});
    const ordered = [
      ...ENDING_ORDER.filter((id) => endingIds.includes(id)),
      ...endingIds.filter((id) => !(ENDING_ORDER as readonly string[]).includes(id)),
    ];
    const total = ordered.length;
    const count = ordered.filter((id) => unlockedSet.has(id)).length;

    const head = create('div', 'gallery-screen__head');
    const heading = create('div', 'gallery-screen__heading');
    heading.appendChild(create('div', 'gallery-screen__eyebrow', 'GALLERY'));
    heading.appendChild(create('h2', 'gallery-screen__title', '结局图鉴'));
    head.appendChild(heading);
    const closeBtn = makeButton('✕', 'icon-btn', onClose);
    closeBtn.setAttribute('aria-label', '关闭图鉴');
    head.appendChild(closeBtn);
    this.galleryEl.appendChild(head);

    this.galleryEl.appendChild(create('p', 'gallery-screen__progress', `已解锁 ${count} / ${total}`));

    const grid = create('div', 'gallery-grid');
    for (const id of ordered) {
      const ending = this.story.endings[id];
      if (!ending) continue;
      const isUnlocked = unlockedSet.has(id);
      const cell = create('div', `gallery-cell${isUnlocked ? '' : ' gallery-cell--locked'}`);
      const img = create('div', 'gallery-cell__img');
      if (isUnlocked) {
        const url = assetUrl('cg', ending.cg, 'jpg');
        void this.loadImageUrl(url).then((finalUrl) => {
          img.style.backgroundImage = `url("${finalUrl}")`;
        });
        img.setAttribute('role', 'img');
        img.setAttribute('aria-label', ending.title);
      } else {
        img.textContent = '？';
      }
      cell.appendChild(img);
      cell.appendChild(create('div', 'gallery-cell__label', isUnlocked ? ending.title : '尚未解锁'));
      grid.appendChild(cell);
    }
    this.galleryEl.appendChild(grid);
    this.galleryEl.appendChild(create('p', 'gallery-screen__hint', '认真做出每一个小选择，收集全部四个结局。'));

    this.galleryEl.hidden = false;
    this.galleryEl.scrollTop = 0;
  }

  hideGallery(): void {
    this.galleryEl.hidden = true;
    this.galleryEl.innerHTML = '';
  }

  // ───────────────────────── Toast ─────────────────────────

  showToast(message: string, duration = 2200): void {
    window.clearTimeout(this.toastTimer);
    this.toastEl.textContent = message;
    this.toastEl.hidden = false;
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('visible');
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
      window.setTimeout(() => {
        this.toastEl.hidden = true;
      }, 260);
    }, duration);
  }
}
