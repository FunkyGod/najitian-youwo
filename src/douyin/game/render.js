// Canvas 2D 绘制工具：圆角、文字换行/等比缩放、封面裁剪、小爱心等
let bodyFamily = 'sans-serif';
let titleFamily = 'serif';

export function setFontFamilies(body, title) {
  if (body) bodyFamily = body;
  if (title) titleFamily = title;
}

export function bodyFont(size, weight = '500') {
  return `${weight} ${size}px ${bodyFamily}, "PingFang SC", "Microsoft YaHei", sans-serif`;
}

export function titleFont(size, weight = '600') {
  return `${weight} ${size}px ${titleFamily}, "Songti SC", "SimSun", serif`;
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

export function fillRound(ctx, x, y, w, h, r, fill) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function strokeRound(ctx, x, y, w, h, r, stroke, lineWidth = 1) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

export function drawHeart(ctx, cx, cy, r, fill) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.9);
  ctx.bezierCurveTo(cx - r * 1.5, cy - r * 0.1, cx - r * 0.9, cy - r * 1.15, cx, cy - r * 0.42);
  ctx.bezierCurveTo(cx + r * 0.9, cy - r * 1.15, cx + r * 1.5, cy - r * 0.1, cx, cy + r * 0.9);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

/** 按字符折行，保留原始字符（中文逐字换行） */
export function wrapLines(ctx, text, maxWidth, maxLines = 6) {
  const chars = Array.from(String(text ?? ''));
  const lines = [];
  let line = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === '\n') {
      lines.push(line);
      line = '';
      continue;
    }
    const test = line + ch;
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line || lines.length === 0) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1);
    kept[maxLines - 1] = last + '…';
    return kept;
  }
  return lines;
}

/**
 * 在矩形区域内居中绘制文字：先按给定字号折行，超行或超宽时逐级等比缩小，不压扁字形。
 * options: { fontSize, minFontSize, fontWeight, family ('body'|'title'), lineHeight, maxLines, color, align, baseline }
 */
export function drawFittedText(ctx, text, x, y, maxWidth, maxHeight, options = {}) {
  const {
    fontSize = 16,
    minFontSize = 11,
    fontWeight = '500',
    family = 'body',
    lineHeight = 1.45,
    maxLines = 4,
    color = '#FFFFFF',
    align = 'center',
    vAlign = 'middle',
    shadow = false,
  } = options;
  const fontFn = family === 'title' ? titleFont : bodyFont;
  let size = fontSize;
  let lines = [];
  let step = 0;
  while (size >= minFontSize) {
    ctx.font = fontFn(size, fontWeight);
    lines = wrapLines(ctx, text, maxWidth, maxLines);
    const widthOk = lines.every((l) => ctx.measureText(l).width <= maxWidth + 0.5);
    const heightOk = lines.length * size * lineHeight <= maxHeight + 0.5;
    const lineCountOk = lines.length <= maxLines;
    if (widthOk && heightOk && lineCountOk && !(lines.length === maxLines && String(text).length > lines.join('').replace('…', '').length)) {
      break;
    }
    size = step === 0 ? size - 1 : size - 1;
    step++;
  }
  ctx.font = fontFn(Math.max(minFontSize, size), fontWeight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const lh = Math.max(minFontSize, size) * lineHeight;
  const totalH = lines.length * lh;
  let startY;
  if (vAlign === 'top') startY = y + lh / 2;
  else if (vAlign === 'bottom') startY = y - totalH + lh / 2;
  else startY = y - totalH / 2 + lh / 2;
  if (shadow) {
    ctx.fillStyle = 'rgba(38,25,18,0.42)';
    for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], x + 1, startY + i * lh + 2);
    ctx.fillStyle = color;
  }
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x, startY + i * lh);
  }
  return { fontSize: Math.max(minFontSize, size), lines: lines.length, height: totalH };
}

/** 单行文字（超宽等比缩小） */
export function drawSingleLine(ctx, text, x, y, maxWidth, options = {}) {
  const { fontSize = 16, minFontSize = 10, fontWeight = '600', family = 'body', color = '#FFFFFF', align = 'center', shadow = false } = options;
  const fontFn = family === 'title' ? titleFont : bodyFont;
  let size = fontSize;
  ctx.font = fontFn(size, fontWeight);
  while (size > minFontSize && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = fontFn(size, fontWeight);
  }
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (shadow) {
    ctx.fillStyle = 'rgba(38,25,18,0.42)';
    ctx.fillText(String(text ?? ''), x + 1, y + 2);
  }
  ctx.fillStyle = color;
  ctx.fillText(String(text ?? ''), x, y);
  return size;
}

/** 以 cover 方式铺满绘制图片（无黑边） */
export function drawCover(ctx, img, x, y, w, h) {
  if (!img || !img.naturalWidth || !img.naturalHeight) return false;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  return true;
}

/** 立绘：底部居中绘制（保持比例，不拉伸） */
export function drawPortraitBottom(ctx, img, x, y, w, h) {
  if (!img || !img.naturalWidth || !img.naturalHeight) return false;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.min(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh);
  ctx.drawImage(img, dx, dy, dw, dh);
  return true;
}

export function hitRect(rect, x, y) {
  return !!rect && x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
