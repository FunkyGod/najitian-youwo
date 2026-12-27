// 详情页场景：《那几天，有我》完整竖屏图文剧情（Canvas 2D 完整迁移）
// 标题 → 章节卡 → 剧情打字机 → 选择分支 → 回复 → 结局 → 图鉴 / 菜单 / 数值
import story from '../../story/story.json';
import { createInitialState, restoreState, applyChoice, evaluateGate, unlockEnding, isResumableNode, serializeState } from '../../engine/game';
import { ENDING_ORDER } from '../../engine/types';
import { assetUrl, getImage, ensureImage } from '../game/assets.js';
import { centeredBand, placeCenteredHitbox } from '../safe-layout.js';
import {
  drawCover, drawPortraitBottom, fillRound, strokeRound, drawHeart, drawFittedText, drawSingleLine,
  roundRectPath, hitRect, clamp,
} from '../game/render.js';

const SAVE_KEY = 'najitian_douyin_save_v1';
const TOTAL_ENDINGS = Object.keys(story.endings).length;

function loadSaveData() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1 || typeof data.nodeId !== 'string') return null;
    return data;
  } catch (e) {
    return null;
  }
}

function writeSaveData(data) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (e) {
    /* 忽略存储失败，游戏仍可继续 */
  }
}

class DetailScene {
  constructor(deps) {
    this.audio = deps.audio;
    this.invalidate = deps.invalidate;
    this.token = 0;
    this.state = createInitialState(story, []);
    this.mode = 'title';
    this.mounted = false;
    this.lastNow = 0;
    this.menuOpen = false;
    this.galleryOpen = false;
    this.galleryFrom = 'title';
    this.statsVisible = false;
    this.bgKey = 'bg_title';
    this.bgImage = null;
    this.bgLoadToken = 0;
    this.portraitKey = null;
    this.chapterLabel = '';
    this.speaker = '';
    this.currentText = '';
    this.typedText = '';
    this.dialogueVisible = false;
    this.choices = null;
    this.selectedChoice = -1;
    this.locked = false;
    this.pendingNext = null;
    this.typer = null;
    this.transition = null;
    this.autoTimer = 0;
    this.chapterCard = null;
    this.ending = null;
    this.titleInfo = { canContinue: false, unlockedCount: 0, totalEndings: TOTAL_ENDINGS };
    this.hudVisible = false;
    this.toast = null;
    this.hit = {};
    this.lastBlinkBucket = -1;
    this.blinkTime = 0;
    this.view = { w: 390, h: 844, regions: null };
    this.chapterById = new Map();
    for (const ch of story.meta.chapters || []) this.chapterById.set(ch.id, ch);
  }

  // ───────────────── 生命周期 ─────────────────
  mount() {
    this.mounted = true;
    this.lastNow = 0;
    if (this.mode === 'title') this.showTitle();
    else this.invalidate();
  }

  unmount() {
    this.mounted = false;
    this.saveNow();
  }

  saveNow() {
    try {
      writeSaveData(serializeState(this.state, Date.now()));
    } catch (e) {
      /* ignore */
    }
  }

  // ───────────────── 资源 ─────────────────
  setBg(key) {
    const next = key || null;
    if (next === this.bgKey) return;
    this.bgKey = next;
    this.bgLoadToken += 1;
    const token = this.bgLoadToken;
    if (!next) {
      this.bgImage = null;
      return;
    }
    const src = assetUrl('bg', next);
    const existing = getImage(src);
    if (existing) {
      this.bgImage = existing;
      return;
    }
    ensureImage(src).then((img) => {
      if (token !== this.bgLoadToken || next !== this.bgKey) return;
      if (img) this.bgImage = img;
      this.invalidate();
    });
  }

  drawBackground(ctx, view) {
    const { w, h } = view;
    ctx.fillStyle = '#E9DCCB';
    ctx.fillRect(0, 0, w, h);
    if (!this.bgImage && this.bgKey) {
      const src = assetUrl('bg', this.bgKey);
      const existing = getImage(src);
      if (existing) this.bgImage = existing;
      else ensureImage(src).then((img) => {
        if (img && src === assetUrl('bg', this.bgKey)) {
          this.bgImage = img;
          this.invalidate();
        }
      });
    }
    if (this.bgImage) drawCover(ctx, this.bgImage, 0, 0, w, h);
  }

  // ───────────────── 流程 ─────────────────
  showTitle() {
    this.token += 1;
    this.mode = 'title';
    this.pendingNext = null;
    this.lastChapter = null;
    this.menuOpen = false;
    this.galleryOpen = false;
    this.choices = null;
    this.dialogueVisible = false;
    this.ending = null;
    this.chapterCard = null;
    this.typer = null;
    this.transition = null;
    this.hudVisible = false;
    this.statsVisible = false;
    this.portraitKey = null;
    this.speaker = '';
    this.currentText = '';
    this.typedText = '';
    this.toast = null;
    this.setBg('bg_title');
    this.audio.playBgm('bgm_warm');
    const save = loadSaveData();
    const restored = restoreState(story, save);
    if (restored) {
      this.state = { ...this.state, unlockedEndings: restored.unlockedEndings };
    }
    const canContinue = !!restored && isResumableNode(story, restored.nodeId);
    this.titleInfo = {
      canContinue,
      unlockedCount: this.state.unlockedEndings.length,
      totalEndings: TOTAL_ENDINGS,
    };
    this.invalidate();
  }

  startNewGame() {
    this.token += 1;
    this.state = createInitialState(story, this.state.unlockedEndings);
    this.lastChapter = null;
    this.audio.playBgm('bgm_daily');
    this.enterNode(story.meta.start);
  }

  continueGame() {
    const save = loadSaveData();
    const restored = restoreState(story, save);
    if (!restored || !isResumableNode(story, restored.nodeId)) {
      this.showToast('存档已失效，将开始新游戏');
      this.startNewGame();
      return;
    }
    this.state = restored;
    this.lastChapter = null;
    this.audio.playBgm('bgm_daily');
    this.enterNode(restored.nodeId, { skipCard: true });
  }

  enterNode(nodeId, opts = {}) {
    const node = story.nodes[nodeId];
    if (!node) {
      this.showTitle();
      this.showToast('剧情节点缺失，已返回标题');
      return;
    }
    const token = ++this.token;
    this.menuOpen = false;
    this.galleryOpen = false;
    this.ending = null;
    this.pendingNext = null;
    this.autoTimer = 0;
    this.transition = null;
    this.typer = null;
    this.choices = null;
    this.selectedChoice = -1;
    this.locked = false;
    this.dialogueVisible = false;
    this.toast = null;
    this.state = { ...this.state, nodeId };
    this.saveNow();
    this.setBg(node.bg || null);
    this.portraitKey = null;
    this.chapterLabel = this.chapterTitle(node.chapter);

    if (node.type === 'ending_gate') {
      const go = () => {
        if (token !== this.token) return;
        const nextId = evaluateGate(this.state.stats, node.rules, node.default);
        this.enterNode(nextId, { skipCard: true });
      };
      if (!opts.skipCard && this.lastChapter !== node.chapter) {
        this.lastChapter = node.chapter;
        this.startChapterCard(node.chapter, go);
      } else {
        this.lastChapter = node.chapter;
        go();
      }
      return;
    }

    if (!opts.skipCard && this.lastChapter !== node.chapter) {
      this.lastChapter = node.chapter;
      this.startChapterCard(node.chapter, () => {
        if (token !== this.token) return;
        this.continueNode(node);
      });
      return;
    }
    this.lastChapter = node.chapter;
    this.continueNode(node);
  }

  chapterTitle(chapterId) {
    const ch = this.chapterById.get(chapterId);
    return ch ? ch.title : '';
  }

  continueNode(node) {
    this.hudVisible = true;
    this.portraitKey = node.portrait || null;
    if (node.sfx) this.audio.playSfx(node.sfx);
    if (node.type === 'ending') {
      this.enterEnding(node);
      return;
    }
    this.presentNode(node);
  }

  presentNode(node) {
    this.dialogueVisible = true;
    this.speaker = node.speaker || '';
    this.currentText = node.text || '';
    this.choices = node.type === 'choice' ? node.choices : null;
    this.selectedChoice = -1;
    this.locked = false;
    this.mode = 'typing';
    const token = this.token;
    this.startTyping(this.currentText, () => {
      if (token !== this.token) return;
      if (node.type === 'choice') {
        this.mode = 'choice';
      } else {
        this.mode = 'say';
        this.pendingNext = node.next;
        if (typeof node.wait === 'number' && node.wait > 0) this.autoTimer = node.wait / 1000;
      }
      this.invalidate();
    });
  }

  startTyping(text, onDone) {
    this.typedText = '';
    this.typer = { chars: Array.from(String(text || '')), shown: 0, acc: 0, onDone };
    this.invalidate();
  }

  finishTyping() {
    if (!this.typer) return;
    const cb = this.typer.onDone;
    this.typedText = this.typer.chars.join('');
    this.typer = null;
    if (cb) cb();
    this.invalidate();
  }

  handleAdvance() {
    if (this.mode === 'typing' || this.mode === 'reply-typing') {
      this.finishTyping();
      return;
    }
    if (this.mode === 'say' || this.mode === 'reply') {
      const next = this.pendingNext;
      if (!next) return;
      this.autoTimer = 0;
      this.enterNode(next);
    }
  }

  handleChoice(index) {
    if (this.mode !== 'choice' || !this.choices || this.locked) return;
    const node = story.nodes[this.state.nodeId];
    if (!node || node.type !== 'choice') return;
    if (!node.choices[index]) return;
    this.locked = true;
    this.selectedChoice = index;
    let result;
    try {
      result = applyChoice(story, this.state, this.state.nodeId, index);
    } catch (e) {
      this.showToast('选项数据异常');
      this.locked = false;
      this.selectedChoice = -1;
      this.invalidate();
      return;
    }
    this.state = result.state;
    this.mode = 'transition';
    this.transition = { token: this.token, elapsed: 0, delay: 0.26, result };
    this.invalidate();
  }

  applyTransition(tr) {
    if (!tr.result.reply) {
      this.enterNode(tr.result.next);
      return;
    }
    const token = this.token;
    this.mode = 'reply-typing';
    this.dialogueVisible = true;
    this.speaker = '';
    this.currentText = tr.result.reply;
    this.choices = null;
    this.startTyping(tr.result.reply, () => {
      if (token !== this.token) return;
      this.mode = 'reply';
      this.pendingNext = tr.result.next;
      this.invalidate();
    });
  }

  enterEnding(node) {
    this.token += 1;
    this.typer = null;
    this.transition = null;
    this.chapterCard = null;
    this.mode = 'ending';
    this.dialogueVisible = false;
    this.choices = null;
    this.hudVisible = false;
    this.menuOpen = false;
    this.galleryOpen = false;
    this.statsVisible = false;
    this.state = unlockEnding(this.state, node.endingId);
    this.saveNow();
    const meta = story.endings[node.endingId];
    if (!meta) {
      this.showToast('结局数据缺失');
      return;
    }
    this.audio.playBgm('bgm_ending');
    this.ending = { id: node.endingId, meta, quote: node.text || '' };
    ensureImage(assetUrl('cg', meta.cg));
    this.invalidate();
  }

  // ───────────────── 章节卡 ─────────────────
  startChapterCard(chapterId, onDone) {
    const chapter = this.chapterById.get(chapterId);
    if (!chapter) {
      onDone();
      return;
    }
    this.mode = 'chapter';
    this.chapterCard = { chapter, elapsed: 0, closing: false, closeElapsed: 0, onDone };
    this.dialogueVisible = false;
    this.choices = null;
    this.portraitKey = null;
    this.hudVisible = false;
    this.invalidate();
  }

  finishChapterCard() {
    const card = this.chapterCard;
    if (!card || card.closing) return;
    card.closing = true;
    card.closeElapsed = 0;
    this.invalidate();
  }

  // ───────────────── 覆盖层 ─────────────────
  openGallery(from) {
    this.galleryOpen = true;
    this.galleryFrom = from;
    this.menuOpen = false;
    this.invalidate();
  }

  closeGallery() {
    this.galleryOpen = false;
    this.invalidate();
  }

  openMenu() {
    if (!this.hudVisible) return;
    if (!['typing', 'say', 'choice', 'reply-typing', 'reply', 'transition'].includes(this.mode)) return;
    this.menuOpen = true;
    this.invalidate();
  }

  closeMenu() {
    this.menuOpen = false;
    this.invalidate();
  }

  showToast(text) {
    this.toast = { text, remaining: 2.2 };
    this.invalidate();
  }

  // ───────────────── 更新 ─────────────────
  update(now) {
    if (!this.mounted) return false;
    if (this.lastNow === 0) this.lastNow = now;
    const dt = Math.min(0.05, Math.max(0, (now - this.lastNow) / 1000));
    this.lastNow = now;
    let active = false;

    if (this.toast) {
      this.toast.remaining -= dt;
      if (this.toast.remaining <= 0) this.toast = null;
      active = true;
    }

    if (this.chapterCard) {
      active = true;
      const card = this.chapterCard;
      if (card.closing) {
        card.closeElapsed += dt;
        if (card.closeElapsed >= 0.28) {
          const cb = card.onDone;
          this.chapterCard = null;
          if (cb) cb();
        }
      } else {
        card.elapsed += dt;
        if (card.elapsed >= 2.6) this.finishChapterCard();
      }
    }

    if (this.typer) {
      active = true;
      const t = this.typer;
      t.acc += dt;
      const chars = t.chars;
      while (t.shown < chars.length && t.acc >= 0.022) {
        const ch = chars[t.shown];
        t.shown += 1;
        t.acc -= /[，。！？…、；：,.!?;:—~～]/.test(ch) ? 0.0528 : 0.022;
      }
      this.typedText = chars.slice(0, t.shown).join('');
      if (t.shown >= chars.length && t.acc >= 0) {
        const cb = t.onDone;
        this.typer = null;
        if (cb) cb();
      }
    }

    if (this.transition) {
      active = true;
      const tr = this.transition;
      if (tr.token !== this.token) {
        this.transition = null;
      } else {
        tr.elapsed += dt;
        if (tr.elapsed >= tr.delay) {
          this.transition = null;
          this.applyTransition(tr);
        }
      }
    }

    // 对话已显示完成时，右下角继续指示三角缓慢呼吸（约 7fps 局部刷新，避免空闲时持续高帧重绘）
    if (this.dialogueVisible && (this.mode === 'say' || this.mode === 'reply')) {
      const bucket = Math.floor(now / 140);
      if (bucket !== this.lastBlinkBucket) {
        this.lastBlinkBucket = bucket;
        this.blinkTime = now;
        active = true;
      }
    }

    if (!this.typer && (this.mode === 'say' || this.mode === 'reply') && this.autoTimer > 0) {
      this.autoTimer -= dt;
      active = true;
      if (this.autoTimer <= 0 && this.pendingNext) {
        this.autoTimer = 0;
        const next = this.pendingNext;
        this.enterNode(next);
      }
    }
    return active;
  }

  // ───────────────── 输入 ─────────────────
  tap(x, y) {
    if (!this.mounted) return;
    if (this.menuOpen) {
      const btns = this.hit.menuBtns || [];
      for (const b of btns) {
        if (hitRect(b, x, y)) {
          this.handleMenuAction(b.id);
          return;
        }
      }
      this.closeMenu();
      return;
    }
    if (this.galleryOpen) {
      if (hitRect(this.hit.galleryClose, x, y)) this.closeGallery();
      return;
    }
    if (this.mode === 'title') {
      for (const b of this.hit.titleBtns || []) {
        if (hitRect(b, x, y)) {
          if (b.id === 'start') this.startNewGame();
          else if (b.id === 'continue') this.continueGame();
          else if (b.id === 'gallery') this.openGallery('title');
          return;
        }
      }
      return;
    }
    if (this.hudVisible && hitRect(this.hit.menuBtn, x, y)) {
      this.openMenu();
      return;
    }
    if (this.mode === 'chapter') {
      this.finishChapterCard();
      return;
    }
    if (this.mode === 'ending') {
      for (const b of this.hit.endingBtns || []) {
        if (hitRect(b, x, y)) {
          if (b.id === 'replay') this.startNewGame();
          else if (b.id === 'title') this.showTitle();
          else if (b.id === 'gallery') this.openGallery('ending');
          return;
        }
      }
      return;
    }
    if (this.mode === 'choice') {
      for (const b of this.hit.choiceBtns || []) {
        if (hitRect(b, x, y)) {
          this.handleChoice(b.index);
          return;
        }
      }
      return;
    }
    if (this.mode === 'typing' || this.mode === 'reply-typing') {
      this.finishTyping();
      return;
    }
    if (this.mode === 'say' || this.mode === 'reply') {
      this.handleAdvance();
    }
  }

  handleMenuAction(id) {
    if (id === 'toggleStats') {
      this.statsVisible = !this.statsVisible;
      this.invalidate();
      return;
    }
    if (id === 'restart') {
      this.closeMenu();
      this.startNewGame();
      return;
    }
    if (id === 'title') {
      this.closeMenu();
      this.showTitle();
      return;
    }
    if (id === 'close') this.closeMenu();
  }

  // ───────────────── 绘制 ─────────────────
  draw(ctx, view) {
    this.view = view;
    this.hit = {};
    const { w, h } = view;
    if (this.mode === 'ending' && this.ending) this.drawEnding(ctx, view);
    else if (this.mode === 'title') this.drawTitle(ctx, view);
    else this.drawStory(ctx, view);
    if (this.galleryOpen) this.drawGallery(ctx, view);
    if (this.menuOpen) this.drawMenu(ctx, view);
    if (this.toast) this.drawToast(ctx, view);
  }

  drawTitle(ctx, view) {
    const { w, h, regions } = view;
    const safe = regions.safe;
    // 背景
    this.drawBackground(ctx, view);
    ctx.fillStyle = 'rgba(30,22,18,0.26)';
    ctx.fillRect(0, 0, w, h * 0.42);
    ctx.fillStyle = 'rgba(26,18,14,0.48)';
    ctx.fillRect(0, h * 0.56, w, h * 0.44);

    const band = centeredBand(safe.top + 16, safe.top + 260, regions);
    const cx = band.cx;
    const titleSize = Math.max(34, Math.min(52, band.width * 0.19));
    let y = safe.top + 62;
    drawSingleLine(ctx, 'A LITTLE STORY ABOUT CARE', cx, y, band.width - 20, {
      fontSize: 10, minFontSize: 8, fontWeight: '600', color: 'rgba(255,250,242,0.94)', shadow: true,
    });
    y += 40;
    drawSingleLine(ctx, '那几天，有我', cx, y, band.width - 10, {
      fontSize: titleSize, minFontSize: 28, fontWeight: '600', family: 'title', color: '#FFF8EE', shadow: true,
    });
    y += titleSize * 0.74 + 16;
    drawSingleLine(ctx, 'S O M E   D A Y S ,   W I T H   Y O U', cx, y, band.width - 24, {
      fontSize: 11, minFontSize: 8, fontWeight: '500', color: 'rgba(255,246,234,0.95)', shadow: true,
    });
    y += 24;
    ctx.strokeStyle = 'rgba(255,246,234,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 66, y);
    ctx.lineTo(cx - 14, y);
    ctx.moveTo(cx + 14, y);
    ctx.lineTo(cx + 66, y);
    ctx.stroke();
    drawHeart(ctx, cx, y, 6, '#F08B78');

    // 标语 + 按钮
    const actions = [];
    actions.push({ id: 'start', label: '开始游戏', kind: 'primary' });
    if (this.titleInfo.canContinue) actions.push({ id: 'continue', label: '继续游戏', kind: 'ghost' });
    actions.push({ id: 'gallery', label: '结局图鉴', kind: 'ghost' });
    const ab = centeredBand(safe.bottom - 250, safe.bottom, regions);
    const bw = Math.min(ab.width - 28, 300);
    const bh = 50;
    const gap = 10;
    const totalH = actions.length * bh + (actions.length - 1) * gap;
    const footerY = safe.bottom - 8;
    const buttonsBottom = footerY - 20;
    let byTop = Math.max(safe.top + 270, buttonsBottom - totalH);
    if (byTop + totalH > buttonsBottom) byTop = buttonsBottom - totalH;
    const bx = ab.cx - bw / 2;
    this.hit.titleBtns = [];
    actions.forEach((a, i) => {
      const r = { x: bx, y: byTop + i * (bh + gap), width: bw, height: bh };
      this.drawButton(ctx, r, a.label, a.kind);
      this.hit.titleBtns.push({ ...r, id: a.id });
    });
    // 标语放在顶部标题下、按钮上方？原版在按钮上方；这里放在按钮区上方，保证不与按钮重叠
    const tagY = Math.max(safe.top + 250, byTop - 28);
    drawFittedText(ctx, '在她最需要的那几天，学着好好照顾一个人。', cx, tagY, Math.min(ab.width - 20, 300), 40, {
      fontSize: 14, minFontSize: 11, fontWeight: '600', lineHeight: 1.5, maxLines: 2, color: 'rgba(255,248,240,0.97)', shadow: true,
    });
    drawSingleLine(ctx, `已解锁结局 ${this.titleInfo.unlockedCount} / ${this.titleInfo.totalEndings} · 建议竖屏体验`, cx, footerY, ab.width - 12, {
      fontSize: 11, minFontSize: 9, fontWeight: '500', color: 'rgba(255,246,236,0.82)',
    });
  }

  drawStory(ctx, view) {
    const { w, h, regions } = view;
    const safe = regions.safe;
    this.drawBackground(ctx, view);

    // 对话区域几何（提前算好，立绘与选项依赖）
    const dlgH = Math.min(176, Math.max(128, h * 0.215));
    const dlgBand = centeredBand(Math.max(safe.top + 70, safe.bottom - dlgH - 12), safe.bottom - 10, regions);
    const dlgW = Math.min(dlgBand.width, w - 24, 360);
    const dlg = {
      x: dlgBand.cx - dlgW / 2,
      y: safe.bottom - 12 - dlgH,
      width: dlgW,
      height: dlgH,
    };

    // 顶部与底部轻微压暗，保证文字可读（固定半透明色块）
    ctx.fillStyle = 'rgba(24,17,13,0.22)';
    ctx.fillRect(0, 0, w, Math.min(safe.top + 64, h * 0.24));
    ctx.fillStyle = 'rgba(24,17,13,0.20)';
    ctx.fillRect(0, dlg.y - 20, w, h - (dlg.y - 20));

    // 立绘：底部居中灌入到对话框上方
    if (this.portraitKey) {
      const src = assetUrl('char', this.portraitKey);
      const img = getImage(src);
      if (!img) ensureImage(src);
      else {
        const top = safe.top + 46;
        const bottom = dlg.y + 26;
        drawPortraitBottom(ctx, img, 0, top, w, Math.max(120, bottom - top));
        ctx.fillStyle = 'rgba(24,17,13,0.16)';
        ctx.fillRect(0, bottom - 30, w, 30);
      }
    }

    // HUD 顶栏（整条居中，菜单按钮位于条内右侧）
    if (this.hudVisible) {
      const hb = centeredBand(safe.top + 4, safe.top + 52, regions);
      const barW = Math.min(hb.width, 340);
      const barH = 40;
      const barX = hb.cx - barW / 2;
      const barY = hb.top;
      fillRound(ctx, barX, barY, barW, barH, barH / 2, 'rgba(38,26,20,0.58)');
      strokeRound(ctx, barX + 0.5, barY + 0.5, barW - 1, barH - 1, (barH - 1) / 2, 'rgba(255,240,224,0.18)', 1);
      const menuSize = 34;
      const menuX = barX + barW - menuSize - 3;
      const menuY = barY + (barH - menuSize) / 2;
      this.hit.menuBtn = { x: menuX - 4, y: menuY - 3, width: menuSize + 8, height: menuSize + 6 };
      // 三横线菜单图标
      ctx.strokeStyle = 'rgba(255,248,240,0.92)';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(menuX + 9, menuY + menuSize / 2 + i * 6);
        ctx.lineTo(menuX + menuSize - 9, menuY + menuSize / 2 + i * 6);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
      drawSingleLine(ctx, this.chapterLabel, barX + (barW - menuSize - 6) / 2 + 2, barY + barH / 2 + 0.5, barW - menuSize - 26, {
        fontSize: 13, minFontSize: 10, fontWeight: '600', color: 'rgba(255,248,240,0.95)',
      });

      // 数值面板（居中显示于顶栏下方）
      if (this.statsVisible) {
        const sb = centeredBand(safe.top + 56, safe.top + 130, regions);
        const sw = Math.min(sb.width, 220);
        const sx = sb.cx - sw / 2;
        const sy = sb.top;
        fillRound(ctx, sx, sy, sw, 64, 12, 'rgba(38,26,20,0.68)');
        strokeRound(ctx, sx + 0.5, sy + 0.5, sw - 1, 63, 12, 'rgba(255,240,224,0.16)', 1);
        const rows = [
          { label: story.stats.care.label, value: Math.round(this.state.stats.care), color: '#F09A86' },
          { label: story.stats.trust.label, value: Math.round(this.state.stats.trust), color: '#8FB7D8' },
        ];
        rows.forEach((row, i) => {
          const ry = sy + 10 + i * 26;
          drawSingleLine(ctx, row.label, sx + 14, ry + 6, sw - 70, {
            fontSize: 11, minFontSize: 9, fontWeight: '600', color: 'rgba(255,245,235,0.9)', align: 'left',
          });
          drawSingleLine(ctx, String(row.value), sx + sw - 14, ry + 6, 40, {
            fontSize: 12, minFontSize: 9, fontWeight: '700', color: '#FFF8F0', align: 'right',
          });
          fillRound(ctx, sx + 14, ry + 15, sw - 28, 4, 2, 'rgba(255,240,224,0.18)');
          const fillW = Math.max(0, Math.min(1, row.value / 100)) * (sw - 28);
          if (fillW > 1) fillRound(ctx, sx + 14, ry + 15, fillW, 4, 2, row.color);
        });
      }
    }

    // 对话面板
    if (this.dialogueVisible) {
      fillRound(ctx, dlg.x + 1, dlg.y + 4, dlg.width, dlg.height, 18, 'rgba(20,14,10,0.28)');
      fillRound(ctx, dlg.x, dlg.y, dlg.width, dlg.height, 18, 'rgba(44,30,24,0.86)');
      strokeRound(ctx, dlg.x + 1, dlg.y + 1, dlg.width - 2, dlg.height - 2, 17, 'rgba(255,240,224,0.20)', 1);
      let textTop = dlg.y + 16;
      if (this.speaker && this.speaker !== '旁白') {
        const name = this.speaker;
        ctx.font = '700 12px sans-serif';
        const tw = Math.min(dlg.width - 36, ctx.measureText(name).width + 26);
        const pill = { x: dlg.x + 14, y: dlg.y + 12, width: Math.max(52, tw), height: 24 };
        fillRound(ctx, pill.x, pill.y, pill.width, pill.height, 12, '#EC9380');
        drawSingleLine(ctx, name, pill.x + pill.width / 2, pill.y + pill.height / 2 + 0.5, pill.width - 12, {
          fontSize: 12, minFontSize: 9, fontWeight: '700', color: '#FFFFFF',
        });
        textTop = dlg.y + 46;
      }
      const shown = this.typer ? this.typedText : this.currentText;
      const textAreaH = dlg.y + dlg.height - 14 - textTop;
      drawFittedText(ctx, shown, dlg.x + 16, textTop, dlg.width - 32, textAreaH, {
        fontSize: 16, minFontSize: 12, fontWeight: '500', lineHeight: 1.55, maxLines: 4,
        color: '#FFF5EA', align: 'left', vAlign: 'top',
      });
      if (this.mode === 'say' || this.mode === 'reply') {
        // 右下角小三角提示
        const tx = dlg.x + dlg.width - 22;
        const ty = dlg.y + dlg.height - 18;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + 10, ty);
        ctx.lineTo(tx + 5, ty + 7);
        ctx.closePath();
        const phase = 0.5 + 0.5 * Math.sin(this.blinkTime / 260);
        ctx.fillStyle = `rgba(255,245,234,${(0.3 + 0.6 * phase).toFixed(3)})`;
        ctx.fill();
      }
    }

    // 选项
    if (this.mode === 'choice' && this.choices && this.choices.length) {
      const n = this.choices.length;
      const btnH = 48;
      const gap = 10;
      const total = n * btnH + (n - 1) * gap;
      const bottom = dlg.y - 12;
      const top = Math.max(safe.top + 66, bottom - total);
      const cb = centeredBand(top, Math.min(bottom, top + total), regions);
      const cw = Math.min(cb.width, w - 28, 340);
      const cx = cb.cx - cw / 2;
      this.hit.choiceBtns = [];
      for (let i = 0; i < n; i++) {
        const r = { x: cx, y: top + i * (btnH + gap), width: cw, height: btnH };
        const selected = this.selectedChoice === i;
        const dimmed = this.selectedChoice >= 0 && !selected;
        if (dimmed) {
          fillRound(ctx, r.x, r.y, r.width, r.height, 16, 'rgba(255,248,238,0.45)');
        } else {
          fillRound(ctx, r.x + 1, r.y + 3, r.width, r.height, 16, 'rgba(40,26,18,0.20)');
          fillRound(ctx, r.x, r.y, r.width, r.height, 16, selected ? '#EC9380' : 'rgba(255,248,238,0.94)');
          strokeRound(ctx, r.x + 1, r.y + 1, r.width - 2, r.height - 2, 15, selected ? 'rgba(255,255,255,0.7)' : 'rgba(120,84,64,0.20)', 1);
        }
        drawFittedText(ctx, this.choices[i].text, r.x + r.width / 2, r.y + r.height / 2, r.width - 28, r.height - 10, {
          fontSize: 15, minFontSize: 11, fontWeight: '700', lineHeight: 1.3, maxLines: 2,
          color: selected ? '#FFFFFF' : '#4B3228',
        });
        this.hit.choiceBtns.push({ ...r, index: i });
      }
    }

    // 章节标题卡
    if (this.mode === 'chapter' && this.chapterCard) {
      const card = this.chapterCard;
      const fadeIn = Math.min(1, card.elapsed / 0.26);
      const fadeOut = card.closing ? Math.max(0, 1 - card.closeElapsed / 0.28) : 1;
      const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
      ctx.fillStyle = `rgba(16,11,9,${(0.68 * alpha).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      const chapter = card.chapter;
      const band = centeredBand(safe.top + 60, safe.bottom - 60, regions);
      const cx = band.cx;
      const cy = safe.top + (safe.bottom - safe.top) * 0.44;
      const white = (a) => `rgba(255,246,236,${(a * alpha).toFixed(3)})`;
      drawSingleLine(ctx, `CHAPTER ${String(chapter.id).padStart(2, '0')}`, cx, cy - 78, band.width - 30, {
        fontSize: 12, minFontSize: 9, fontWeight: '600', color: white(0.82),
      });
      ctx.strokeStyle = white(0.5);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 46, cy - 48);
      ctx.lineTo(cx + 46, cy - 48);
      ctx.stroke();
      drawSingleLine(ctx, chapter.title, cx, cy, band.width - 28, {
        fontSize: 26, minFontSize: 18, fontWeight: '600', family: 'title', color: white(1),
      });
      ctx.strokeStyle = white(0.5);
      ctx.beginPath();
      ctx.moveTo(cx - 46, cy + 42);
      ctx.lineTo(cx + 46, cy + 42);
      ctx.stroke();
      if (chapter.subtitle) {
        drawSingleLine(ctx, chapter.subtitle, cx, cy + 76, band.width - 36, {
          fontSize: 14, minFontSize: 11, fontWeight: '500', color: white(0.9),
        });
      }
      drawSingleLine(ctx, '轻触继续', cx, cy + 184, band.width - 40, {
        fontSize: 11, minFontSize: 9, fontWeight: '500', color: white(0.65),
      });
    }
  }

  drawEnding(ctx, view) {
    const { w, h, regions } = view;
    const safe = regions.safe;
    const ending = this.ending;
    const cgSrc = assetUrl('cg', ending.meta.cg);
    const cg = getImage(cgSrc);
    if (!cg) {
      ensureImage(cgSrc);
      this.drawBackground(ctx, view);
    } else {
      drawCover(ctx, cg, 0, 0, w, h);
    }
    ctx.fillStyle = 'rgba(18,12,10,0.50)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(18,12,10,0.32)';
    ctx.fillRect(0, h * 0.42, w, h * 0.58);

    const band = centeredBand(safe.top + 8, safe.bottom - 8, regions);
    const contentW = Math.min(band.width, w - 32, 340);
    const cx = band.cx;
    const x = cx - contentW / 2;

    const unlockedCount = this.state.unlockedEndings.length;
    const stats = this.state.stats;

    // 逐行排版（按安全高度自适应）
    const compact = band.height < 470;
    const yStart = band.top + Math.max(6, (band.height - (compact ? 318 : 348)) / 2);
    let y = yStart;
    drawSingleLine(ctx, `ENDING · ${unlockedCount} / ${TOTAL_ENDINGS}`, cx, y + 8, contentW, {
      fontSize: 11, minFontSize: 9, fontWeight: '600', color: 'rgba(255,246,236,0.86)',
    });
    y += 24;
    drawFittedText(ctx, ending.meta.title, cx, y + 16, contentW, 40, {
      fontSize: compact ? 23 : 26, minFontSize: 17, fontWeight: '600', family: 'title', lineHeight: 1.25, maxLines: 2, color: '#FFF8EE',
    });
    y += 44;
    drawFittedText(ctx, ending.meta.desc, cx, y + 20, contentW - 8, 48, {
      fontSize: 13.5, minFontSize: 11, fontWeight: '500', lineHeight: 1.5, maxLines: 3, color: 'rgba(255,246,236,0.94)',
    });
    y += 46;
    if (ending.quote) {
      drawFittedText(ctx, ending.quote, cx, y + 18, contentW - 8, 44, {
        fontSize: 13, minFontSize: 10.5, fontWeight: '500', lineHeight: 1.5, maxLines: 2, color: 'rgba(255,232,214,0.95)',
      });
      y += 40;
    }
    // 数值行
    const statW = Math.min(contentW, 260);
    const statX = cx - statW / 2;
    fillRound(ctx, statX, y, statW, 42, 12, 'rgba(40,27,20,0.58)');
    strokeRound(ctx, statX + 0.5, y + 0.5, statW - 1, 41, 12, 'rgba(255,240,224,0.18)', 1);
    const half = statW / 2;
    drawSingleLine(ctx, `${story.stats.care.label}  ${Math.round(stats.care)}`, statX + half / 2, y + 21, half - 16, {
      fontSize: 13, minFontSize: 10, fontWeight: '700', color: '#FFE8DD',
    });
    drawSingleLine(ctx, `${story.stats.trust.label}  ${Math.round(stats.trust)}`, statX + half + half / 2, y + 21, half - 16, {
      fontSize: 13, minFontSize: 10, fontWeight: '700', color: '#DCEBFA',
    });
    y += 54;

    // 按钮
    const btnW = Math.min(contentW, 280);
    const bx = cx - btnW / 2;
    const primaryH = compact ? 44 : 46;
    const ghostH = 40;
    this.hit.endingBtns = [];
    const replay = { x: bx, y, width: btnW, height: primaryH };
    this.drawButton(ctx, replay, '再玩一次', 'primary');
    this.hit.endingBtns.push({ ...replay, id: 'replay' });
    y += primaryH + 10;
    const rowGap = 10;
    const rowW = (btnW - rowGap) / 2;
    const bTitle = { x: bx, y, width: rowW, height: ghostH };
    const bGal = { x: bx + rowW + rowGap, y, width: rowW, height: ghostH };
    this.drawButton(ctx, bTitle, '返回标题', 'ghost');
    this.drawButton(ctx, bGal, '查看图鉴', 'ghost');
    this.hit.endingBtns.push({ ...bTitle, id: 'title' }, { ...bGal, id: 'gallery' });
  }

  drawGallery(ctx, view) {
    const { w, h, regions } = view;
    const safe = regions.safe;
    ctx.fillStyle = 'rgba(28,19,15,0.97)';
    ctx.fillRect(0, 0, w, h);

    const head = centeredBand(safe.top + 6, safe.top + 64, regions);
    const headW = Math.min(head.width, 340);
    const hx = head.cx - headW / 2;
    drawSingleLine(ctx, 'GALLERY', hx + 6, head.top + 12, headW - 60, {
      fontSize: 10, minFontSize: 8, fontWeight: '600', color: 'rgba(255,240,224,0.66)', align: 'left',
    });
    drawSingleLine(ctx, '结局图鉴', hx + 6, head.top + 38, headW - 60, {
      fontSize: 20, minFontSize: 15, fontWeight: '600', family: 'title', color: '#FFF6EA', align: 'left',
    });
    const closeSize = 40;
    const closeRect = { x: hx + headW - closeSize, y: head.top + 10, width: closeSize, height: closeSize };
    fillRound(ctx, closeRect.x, closeRect.y, closeRect.width, closeRect.height, 20, 'rgba(255,240,224,0.10)');
    // X 图标（避免字体缺字）
    ctx.strokeStyle = 'rgba(255,246,236,0.9)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(closeRect.x + 13, closeRect.y + 13);
    ctx.lineTo(closeRect.x + closeSize - 13, closeRect.y + closeSize - 13);
    ctx.moveTo(closeRect.x + closeSize - 13, closeRect.y + 13);
    ctx.lineTo(closeRect.x + 13, closeRect.y + closeSize - 13);
    ctx.stroke();
    ctx.lineCap = 'butt';
    this.hit.galleryClose = closeRect;

    const endingIds = Object.keys(story.endings || {});
    const ordered = [
      ...ENDING_ORDER.filter((id) => endingIds.includes(id)),
      ...endingIds.filter((id) => !ENDING_ORDER.includes(id)),
    ];
    const unlockedSet = new Set(this.state.unlockedEndings);
    const count = ordered.filter((id) => unlockedSet.has(id)).length;
    drawSingleLine(ctx, `已解锁 ${count} / ${ordered.length}`, head.cx, head.top + 84, headW - 20, {
      fontSize: 12, minFontSize: 10, fontWeight: '600', color: 'rgba(255,240,224,0.78)',
    });

    const gridTop = head.top + 104;
    const gridBottom = safe.bottom - 46;
    const band = centeredBand(gridTop, gridBottom, regions);
    const gridW = Math.min(band.width, w - 28, 340);
    const gap = 10;
    const cellW = (gridW - gap) / 2;
    const maxCellH = (gridBottom - gridTop - gap) / 2;
    const cellH = Math.max(90, Math.min(cellW * 1.12, maxCellH));
    const gridX = band.cx - gridW / 2;
    this.hit.galleryCells = [];
    ordered.forEach((id, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = gridX + col * (cellW + gap);
      const y = gridTop + row * (cellH + gap);
      const meta = story.endings[id];
      const unlocked = unlockedSet.has(id);
      const imgH = Math.max(50, cellH - 28);
      if (unlocked && meta) {
        const src = assetUrl('cg', meta.cg);
        const img = getImage(src);
        if (!img) ensureImage(src);
        ctx.save();
        roundRectPath(ctx, x, y, cellW, imgH, 12);
        ctx.clip();
        ctx.fillStyle = '#3A2A22';
        ctx.fillRect(x, y, cellW, imgH);
        if (img) drawCover(ctx, img, x, y, cellW, imgH);
        ctx.restore();
        drawSingleLine(ctx, meta.title, x + cellW / 2, y + imgH + 15, cellW - 8, {
          fontSize: 11, minFontSize: 8, fontWeight: '600', color: 'rgba(255,244,232,0.92)',
        });
      } else {
        fillRound(ctx, x, y, cellW, imgH, 12, 'rgba(255,240,224,0.06)');
        strokeRound(ctx, x + 0.5, y + 0.5, cellW - 1, imgH - 1, 12, 'rgba(255,240,224,0.14)', 1);
        drawSingleLine(ctx, '？', x + cellW / 2, y + imgH / 2, cellW - 20, {
          fontSize: 34, minFontSize: 20, fontWeight: '600', family: 'title', color: 'rgba(255,240,224,0.32)',
        });
        drawSingleLine(ctx, '尚未解锁', x + cellW / 2, y + imgH + 15, cellW - 8, {
          fontSize: 11, minFontSize: 8, fontWeight: '500', color: 'rgba(255,240,224,0.5)',
        });
      }
      this.hit.galleryCells.push({ x, y, width: cellW, height: cellH, id });
    });
    drawSingleLine(ctx, '认真做出每一个小选择，收集全部四个结局。', head.cx, safe.bottom - 20, headW - 10, {
      fontSize: 11, minFontSize: 9, fontWeight: '500', color: 'rgba(255,240,224,0.62)',
    });
  }

  drawMenu(ctx, view) {
    const { w, h, regions } = view;
    const safe = regions.safe;
    ctx.fillStyle = 'rgba(14,10,8,0.56)';
    ctx.fillRect(0, 0, w, h);
    const panelW = Math.min(regions.safe ? Math.max(200, Math.min(340, w - 28)) : 320, 330);
    const items = [
      { id: 'toggleStats', label: this.statsVisible ? '隐藏数值' : '显示数值', kind: 'ghost' },
      { id: 'restart', label: '重新开始', kind: 'ghost' },
      { id: 'title', label: '返回标题', kind: 'ghost' },
      { id: 'close', label: '继续故事', kind: 'primary' },
    ];
    const itemH = 46;
    const gap = 8;
    const panelH = 40 + items.length * itemH + (items.length - 1) * gap + 20;
    const band = centeredBand(Math.max(safe.top + 10, safe.bottom - panelH - 8), safe.bottom - 8, regions);
    const px = band.cx - panelW / 2;
    const py = Math.min(safe.bottom - 8 - panelH, Math.max(safe.top + 10, band.top));
    fillRound(ctx, px + 1, py + 4, panelW, panelH, 20, 'rgba(10,7,5,0.35)');
    fillRound(ctx, px, py, panelW, panelH, 20, 'rgba(54,37,29,0.97)');
    strokeRound(ctx, px + 1, py + 1, panelW - 2, panelH - 2, 19, 'rgba(255,240,224,0.18)', 1);
    drawSingleLine(ctx, '菜单', band.cx, py + 24, panelW - 40, {
      fontSize: 16, minFontSize: 12, fontWeight: '600', family: 'title', color: '#FFF6EA',
    });
    let y = py + 44;
    const bw = panelW - 28;
    const bx = px + 14;
    this.hit.menuBtns = [];
    items.forEach((it) => {
      const r = { x: bx, y, width: bw, height: itemH };
      this.drawButton(ctx, r, it.label, it.kind);
      this.hit.menuBtns.push({ ...r, id: it.id });
      y += itemH + gap;
    });
  }

  drawToast(ctx, view) {
    const { w, regions } = view;
    const safe = regions.safe;
    const band = centeredBand(safe.top + 80, safe.top + 130, regions);
    const maxW = Math.min(band.width - 24, 300);
    ctx.font = '600 13px sans-serif';
    const tw = Math.min(maxW, ctx.measureText(this.toast.text).width + 32);
    const rect = { x: band.cx - tw / 2, y: safe.top + 84, width: tw, height: 34 };
    fillRound(ctx, rect.x, rect.y, rect.width, rect.height, 17, 'rgba(30,20,16,0.9)');
    drawSingleLine(ctx, this.toast.text, band.cx, rect.y + rect.height / 2 + 0.5, rect.width - 20, {
      fontSize: 13, minFontSize: 10, fontWeight: '600', color: '#FFF5EA',
    });
  }

  drawButton(ctx, r, label, kind) {
    const radius = Math.min(16, r.height / 2);
    if (kind === 'primary') {
      fillRound(ctx, r.x + 1, r.y + 3, r.width, r.height, radius, 'rgba(40,24,18,0.26)');
      fillRound(ctx, r.x, r.y, r.width, r.height, radius, '#EC9380');
      strokeRound(ctx, r.x + 1, r.y + 1, r.width - 2, r.height - 2, radius - 1, 'rgba(255,244,232,0.85)', 1.4);
      drawSingleLine(ctx, label, r.x + r.width / 2, r.y + r.height / 2 + 0.5, r.width - 24, {
        fontSize: 17, minFontSize: 12, fontWeight: '700', color: '#FFFFFF',
      });
    } else {
      fillRound(ctx, r.x, r.y, r.width, r.height, radius, 'rgba(44,30,24,0.62)');
      strokeRound(ctx, r.x + 0.75, r.y + 0.75, r.width - 1.5, r.height - 1.5, radius - 1, 'rgba(255,240,224,0.45)', 1.2);
      drawSingleLine(ctx, label, r.x + r.width / 2, r.y + r.height / 2 + 0.5, r.width - 20, {
        fontSize: 15, minFontSize: 11, fontWeight: '600', color: '#FFF6EA',
      });
    }
  }
}

export function createDetail(deps) {
  return new DetailScene(deps);
}
