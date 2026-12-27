// Feed 场景：外竖里竖，自绘入口按钮（单击进入详情）；全屏铺满标题画面，居中安全区避让。
import { assetUrl, getImage, ensureImage } from '../game/assets.js';
import { centeredBand, placeCenteredHitbox } from '../safe-layout.js';
import { drawCover, fillRound, strokeRound, drawHeart, drawSingleLine, hitRect, titleFont, drawFittedText as fitCanvasText } from '../game/render.js';

export function createFeed(state, deps) {
  const { audio, onEnterDetail, invalidate } = deps;
  let mounted = false;
  let titleSrc = assetUrl('bg', 'bg_title');
  let btnRect = null;
  let hearts = [];
  let pressUntil = 0;
  let pressed = false;
  let entering = false;
  let lastNow = 0;

  function mount() {
    mounted = true;
    enter();
  }

  function unmount() {
    mounted = false;
    hearts = [];
    pressed = false;
    entering = false;
  }

  function enter() {
    audio.playBgm('bgm_warm');
    ensureImage(titleSrc);
  }

  function tap(x, y, now) {
    if (!mounted) return;
    if (btnRect && hitRect(btnRect, x, y)) {
      pressed = true;
      pressUntil = now + 160;
      invalidate();
      if (!entering && typeof onEnterDetail === 'function') {
        entering = true;
        try {
          const result = onEnterDetail();
          if (result && typeof result.catch === 'function') {
            result.catch(() => {}).finally(() => { entering = false; });
          } else {
            entering = false;
          }
        } catch (e) {
          entering = false;
        }
      }
      return;
    }
    // 非按钮单击：在点击处冒出一颗小爱心作为轻反馈（不跳转、不弹窗）
    hearts.push({ x, y, t: 0, life: 0.75, dx: (Math.random() - 0.5) * 20 });
    if (hearts.length > 8) hearts.shift();
    invalidate();
  }

  function update(now) {
    if (!mounted) return false;
    if (lastNow === 0) lastNow = now;
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;
    let animating = false;
    if (pressed && now >= pressUntil) {
      pressed = false;
      animating = true;
    }
    if (hearts.length) {
      for (const h of hearts) h.t += dt;
      hearts = hearts.filter((h) => h.t < h.life);
      animating = true;
    }
    return animating;
  }

  function draw(ctx, view) {
    const { w, h, regions } = view;
    // 全屏铺满背景；图片未加载完成时先绘制暖色水彩底
    ctx.fillStyle = '#E9DCCB';
    ctx.fillRect(0, 0, w, h);
    const img = getImage(titleSrc);
    if (!img) ensureImage(titleSrc);
    drawCover(ctx, img, 0, 0, w, h);

    // 顶部与底部柔和压暗（用固定半透明色块，避免每帧新建渐变）
    ctx.fillStyle = 'rgba(30, 22, 18, 0.26)';
    ctx.fillRect(0, 0, w, h * 0.42);
    ctx.fillStyle = 'rgba(26, 18, 14, 0.46)';
    ctx.fillRect(0, h * 0.58, w, h * 0.42);

    const safe = regions.safe;
    const topBand = centeredBand(safe.top + 24, safe.top + 260, regions);

    // 小爱心与标题区
    const titleSize = Math.max(34, Math.min(54, topBand.width * 0.185));
    const cx = topBand.cx;
    let y = safe.top + 62;
    drawSingleLine(ctx, 'A LITTLE STORY ABOUT CARE', cx, y, topBand.width - 24, {
      fontSize: 10, minFontSize: 8, fontWeight: '600', color: 'rgba(255,250,242,0.94)', shadow: true,
    });
    y += 36;
    drawSingleLine(ctx, '那几天，有我', cx, y + titleSize * 0.06, topBand.width - 8, {
      fontSize: titleSize, minFontSize: 28, fontWeight: '600', family: 'title', color: '#FFF8EE', shadow: true,
    });
    y += titleSize * 0.72 + 18;
    drawSingleLine(ctx, 'S O M E   D A Y S ,   W I T H   Y O U', cx, y, topBand.width - 30, {
      fontSize: 11, minFontSize: 8, fontWeight: '500', color: 'rgba(255,246,234,0.95)', shadow: true,
    });
    y += 26;
    // 细线 + 小爱心
    ctx.strokeStyle = 'rgba(255,246,234,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 70, y);
    ctx.lineTo(cx - 14, y);
    ctx.moveTo(cx + 14, y);
    ctx.lineTo(cx + 70, y);
    ctx.stroke();
    drawHeart(ctx, cx, y, 6, '#F08B78');

    // 标语
    y += 42;
    fitCanvasText(ctx, '在她最需要的那几天，\n学着好好照顾一个人。', cx, y + 16, Math.min(topBand.width - 40, 300), 64, {
      fontSize: 15, minFontSize: 12, fontWeight: '600', lineHeight: 1.6, maxLines: 2, color: '#4E3327',
    });

    // 底部主按钮：按 Y 区间居中、避开 avoidAreas，底部留 36px 余量
    const bbox = placeCenteredHitbox({
      width: Math.max(150, Math.min(topBand.width, 292)),
      height: 56,
      preferredY: safe.bottom - 36 - 28,
      hardMinWidth: 150,
      minHeight: 48,
      bottomGap: 36,
      avoidGap: 10,
    }, regions);
    btnRect = { x: bbox.x, y: bbox.y, width: bbox.width, height: bbox.height };
    const pressShift = pressed ? 2 : 0;
    const bx = bbox.x;
    const by = bbox.y + pressShift;
    const bw = bbox.width;
    const bh = bbox.height;
    // 阴影（固定偏移半透明底）
    fillRound(ctx, bx + 1, by + 5, bw, bh, bh / 2, 'rgba(40,24,18,0.28)');
    fillRound(ctx, bx, by, bw, bh, bh / 2, pressed ? '#DE8070' : '#EC9380');
    strokeRound(ctx, bx + 1, by + 1, bw - 2, bh - 2, (bh - 2) / 2, 'rgba(255,244,232,0.85)', 1.5);
    // 顶部高光线
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx + bh / 2, by + 7);
    ctx.lineTo(bx + bw - bh / 2, by + 7);
    ctx.stroke();
    drawHeart(ctx, bx + 26, by + bh / 2 - 1, 6, 'rgba(255,248,240,0.95)');
    drawSingleLine(ctx, '陪她度过那几天', bx + bw / 2 + 8, by + bh / 2 + 0.5, bw - bh - 4, {
      fontSize: 19, minFontSize: 14, fontWeight: '700', color: '#FFFFFF',
    });

    // 按钮下方提示
    const hintY = Math.min(safe.bottom - 10, by + bh + 22);
    drawSingleLine(ctx, '5 章 · 82 个剧情节点 · 4 个结局', cx, hintY, topBand.width - 20, {
      fontSize: 11, minFontSize: 9, fontWeight: '500', color: 'rgba(255,246,236,0.85)',
    });

    // 点击爱心反馈
    if (hearts.length) {
      for (const hp of hearts) {
        const k = hp.t / hp.life;
        const alpha = Math.max(0, 1 - k);
        const yy = hp.y - 26 * k;
        const xx = hp.x + hp.dx * k;
        drawHeart(ctx, xx, yy, 7 + 4 * k, `rgba(240,139,120,${(alpha * 0.85).toFixed(3)})`);
      }
    }
  }

  return {
    label: '那几天，有我',
    message() { return '轻触「陪她度过那几天」进入故事'; },
    mount,
    unmount,
    update,
    draw,
    tap,
    cancel() { hearts = []; pressed = false; },
  };
}
