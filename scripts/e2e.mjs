#!/usr/bin/env node
/**
 * 可选端到端冒烟：node scripts/e2e.mjs
 * 依赖：playwright-core + 本机 Chrome（C:/Program Files/Google/Chrome/Application/chrome.exe）
 * 流程：启动 vite preview → 390×844 视口打开 → 标题页 → 走一条路径到结局 →
 *       结局页 → 图鉴 → 返回标题 → 存档 / 继续游戏 → 显示数值菜单。
 * 断言：无 console error / pageerror；截图存 docs/screenshots/。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS_DIR = path.join(ROOT, 'docs/screenshots');
// 端口避开常用开发端口（4173 可能被其他任务占用）；逐个尝试并校验响应内容
const PORT_CANDIDATES = [4291, 4292, 4293, 4294, 4295];

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);

const chromePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));

if (!chromePath) {
  console.log('⚠ 未找到本机 Chrome / Edge，跳过 E2E（设置 CHROME_PATH 可指定浏览器路径）');
  process.exit(0);
}

if (!fs.existsSync(path.join(ROOT, 'dist/index.html'))) {
  console.error('✗ 找不到 dist/index.html，请先运行 npm run build');
  process.exit(1);
}

fs.mkdirSync(SHOTS_DIR, { recursive: true });

let chromium;
try {
  ({ chromium } = await import('playwright-core'));
} catch {
  console.log('⚠ 未安装 playwright-core，跳过 E2E（npm install 后重试）');
  process.exit(0);
}

const failures = [];
const consoleErrors = [];
const notes = [];
const screenshots = [];

function assert(condition, message) {
  if (condition) {
    console.log(`   ✓ ${message}`);
  } else {
    console.log(`   ✗ ${message}`);
    failures.push(message);
  }
}

async function waitForApp(url, timeoutMs = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const html = await res.text();
        if (html.includes('id="stage"') && html.includes('assets-hash')) return true;
      }
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function shot(page, name) {
  const file = path.join(SHOTS_DIR, name);
  await page.screenshot({ path: file });
  screenshots.push(`docs/screenshots/${name}`);
}

const viteBin = path.join(ROOT, 'node_modules/vite/bin/vite.js');

let server = null;
let browser = null;
let BASE_URL = '';
try {
  for (const port of PORT_CANDIDATES) {
    const url = `http://127.0.0.1:${port}/`;
    const proc = spawn(
      process.execPath,
      [viteBin, 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
      { cwd: ROOT, stdio: 'ignore' },
    );
    if (await waitForApp(url)) {
      server = proc;
      BASE_URL = url;
      break;
    }
    proc.kill();
    await new Promise((r) => setTimeout(r, 250));
  }
  if (!server) throw new Error('无法启动 vite preview（候选端口均被占用）');

  browser = await chromium.launch({ executablePath: chromePath, headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
  });
  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[console] ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(`[pageerror] ${err.message}`);
  });

  const clickAdvance = async () => {
    // 点击舞台中上部空白处（避开按钮 / 选项）
    await page.mouse.click(195, 300);
  };

  const walkToEnding = async (maxSteps = 400) => {
    for (let i = 0; i < maxSteps; i += 1) {
      const endingVisible = await page.locator('#ending-layer:not([hidden])').count();
      if (endingVisible > 0) return true;
      const enabledChoices = page.locator('#choices:not([hidden]) .choice-btn:not([disabled])');
      const count = await enabledChoices.count();
      if (count > 0) {
        const firstChoice = enabledChoices.first();
        if (i === 0) notes.push(`首次选择: ${(await firstChoice.textContent())?.trim()}`);
        await firstChoice.click();
        await page.waitForTimeout(320);
        continue;
      }
      await clickAdvance();
      await page.waitForTimeout(130);
    }
    return (await page.locator('#ending-layer:not([hidden])').count()) > 0;
  };

  console.log('▶ E2E 开始（390×844）');

  // ── 1. 标题页 ──
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.locator('#title-screen:not([hidden])').waitFor({ timeout: 10000 });
  await page.waitForTimeout(700);
  assert(await page.locator('.title-screen__title').isVisible(), '标题页显示');
  const titleText = (await page.locator('.title-screen__title').textContent())?.trim();
  assert(titleText === '那几天，有我', `标题文案正确（${titleText}）`);
  await shot(page, '01-title.png');

  // ── 2. 开始游戏 → 章节卡 → 走到结局 ──
  await page.getByRole('button', { name: '开始游戏' }).click();
  await page.waitForTimeout(500);
  const cardVisible = await page.locator('#chapter-card:not([hidden])').count();
  assert(cardVisible > 0, '章节标题卡出现');
  await shot(page, '02-chapter-card.png');
  await page.locator('#chapter-card').click();
  await page.waitForTimeout(700);

  // 走几步后截一张剧情图（等对话框文字显示完）
  for (let i = 0; i < 6; i += 1) {
    const choices = await page.locator('#choices:not([hidden]) .choice-btn').count();
    if (choices > 0) break;
    await clickAdvance();
    await page.waitForTimeout(220);
  }
  await page.waitForTimeout(400);
  await shot(page, '03-story.png');
  assert(await page.locator('#hud:not([hidden])').count() > 0, '剧情 HUD 显示');
  assert(await page.locator('#chapter-label').textContent() !== '', '章节名显示');

  // 点击对话框完成打字机（快速连点两次验证「打字中点击 = 立即出全文」）
  await clickAdvance();
  await page.waitForTimeout(80);
  await clickAdvance();
  await page.waitForTimeout(150);

  const reachedEnding = await walkToEnding();
  assert(reachedEnding, '沿一条选择路径走到结局');
  await page.waitForTimeout(900);

  const endingId = await page.locator('#ending-layer').getAttribute('data-ending-id');
  const endingTitle = (await page.locator('.ending-layer__title').textContent())?.trim();
  const endingDesc = (await page.locator('.ending-layer__desc').textContent())?.trim();
  const endingStats = await page.locator('.ending-stat__value').allTextContents();
  assert(!!endingId, `结局层展示（endingId=${endingId}）`);
  assert(!!endingTitle && !!endingDesc, `结局标题与描述显示（${endingTitle}）`);
  assert(endingStats.length === 2, `最终数值显示（关心 ${endingStats[0]} / 信任 ${endingStats[1]}）`);
  await shot(page, '04-ending.png');

  // ── 3. 结局页 → 图鉴 ──
  await page.getByRole('button', { name: '查看图鉴' }).click();
  await page.waitForTimeout(500);
  assert(await page.locator('#gallery-screen:not([hidden])').count() > 0, '结局页可打开图鉴');
  const cells = await page.locator('.gallery-cell').count();
  const unlockedCells = await page.locator('.gallery-cell:not(.gallery-cell--locked)').count();
  assert(cells === 4, `图鉴 4 格（实际 ${cells}）`);
  assert(unlockedCells >= 1, `至少 1 个结局已解锁（实际 ${unlockedCells}）`);
  await shot(page, '05-gallery.png');
  await page.locator('#gallery-screen button[aria-label="关闭图鉴"]').click();
  await page.waitForTimeout(300);

  // ── 4. 返回标题：不应再有「继续游戏」（已到结局），解锁进度保留 ──
  await page.getByRole('button', { name: '返回标题' }).click();
  await page.waitForTimeout(600);
  assert(await page.locator('#title-screen:not([hidden])').count() > 0, '可从结局返回标题');
  const continueCountAfterEnding = await page.getByRole('button', { name: '继续游戏' }).count();
  assert(continueCountAfterEnding === 0, '结局后标题页不显示「继续游戏」');
  const footer = (await page.locator('.title-screen__footer').textContent())?.trim() ?? '';
  assert(/1\s*\/\s*4/.test(footer), `标题页解锁进度保留（${footer}）`);

  // ── 5. 新开一局 → 菜单显示数值 → 中途刷新 → 继续游戏 ──
  await page.getByRole('button', { name: '开始游戏' }).click();
  await page.waitForTimeout(450);
  if (await page.locator('#chapter-card:not([hidden])').count()) {
    await page.locator('#chapter-card').click();
  }
  await page.waitForTimeout(800);
  // 推进到第一个选择并选第一个
  for (let i = 0; i < 40; i += 1) {
    const choices = page.locator('#choices:not([hidden]) .choice-btn:not([disabled])');
    if ((await choices.count()) > 0) {
      await choices.first().click();
      await page.waitForTimeout(400);
      break;
    }
    await clickAdvance();
    await page.waitForTimeout(150);
  }
  // 打开菜单 → 显示数值
  await page.locator('#menu-btn').click();
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: '显示数值' }).click();
  await page.waitForTimeout(250);
  assert(await page.locator('#stats-panel:not([hidden])').count() > 0, '菜单可开启「显示数值」');
  const careValue = (await page.locator('#stat-care-value').textContent())?.trim();
  notes.push(`显示数值：关心值=${careValue}`);
  await shot(page, '06-stats-menu.png');
  await page.getByRole('button', { name: '继续故事' }).click();
  await page.waitForTimeout(300);
  // 推进 2 步后刷新
  await clickAdvance();
  await page.waitForTimeout(250);
  await clickAdvance();
  await page.waitForTimeout(250);
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#title-screen:not([hidden])').waitFor({ timeout: 10000 });
  await page.waitForTimeout(400);
  const hasContinue = await page.getByRole('button', { name: '继续游戏' }).count();
  assert(hasContinue > 0, '有存档时标题页显示「继续游戏」');
  await shot(page, '07-title-with-save.png');
  await page.getByRole('button', { name: '继续游戏' }).click();
  await page.waitForTimeout(900);
  assert(await page.locator('#hud:not([hidden])').count() > 0, '「继续游戏」恢复到剧情');
  const resumedChapter = (await page.locator('#chapter-label').textContent())?.trim();
  assert(!!resumedChapter, `恢复后章节名正确（${resumedChapter}）`);
  assert(await page.locator('#dialogue:not(.hidden)').count() > 0, '恢复后对话框可见');
  await shot(page, '08-resumed.png');

  // ── 6. 图鉴：锁定格显示 ？ ──
  await page.locator('#menu-btn').click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: '返回标题' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: '结局图鉴' }).click();
  await page.waitForTimeout(400);
  const lockedCells = await page.locator('.gallery-cell--locked').count();
  assert(lockedCells >= 1, `图鉴未解锁格显示 ？（锁定 ${lockedCells} 格）`);
  await page.locator('#gallery-screen button[aria-label="关闭图鉴"]').click();
  await page.waitForTimeout(250);

  // ── 7. 控制台错误 ──
  assert(consoleErrors.length === 0, `无 console error / pageerror（实际 ${consoleErrors.length} 条）`);

  console.log('\n📸 截图：');
  for (const s of screenshots) console.log(`   · ${s}`);
  if (notes.length > 0) {
    console.log('\n📝 记录：');
    for (const n of notes) console.log(`   · ${n}`);
  }
  if (consoleErrors.length > 0) {
    console.log('\n✗ 控制台错误：');
    for (const e of consoleErrors) console.log(`   ${e}`);
  }
} catch (error) {
  failures.push(`E2E 运行异常: ${error?.message ?? error}`);
  console.error('\n✗ E2E 运行异常：', error);
} finally {
  if (browser) await browser.close().catch(() => undefined);
  if (server) server.kill();
}

if (failures.length > 0) {
  console.log(`\n结果：失败（${failures.length} 项未通过）`);
  for (const f of failures) console.log(`   ✗ ${f}`);
  process.exit(1);
}
console.log('\n结果：通过 ✓');
process.exit(0);
