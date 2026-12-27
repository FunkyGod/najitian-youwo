// 适配包无头手机验收：node tools/verify-adapter.mjs <目录> [入口]
// 390x844 与 320x568 各走完整流程：标题 → 开始 → 章节卡 → 推进剧情 → 选择分支 → 结局 → 返回标题。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const DIR = path.resolve(process.argv[2] || '.');
const ENTRY = process.argv[3] || 'index.html';
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.webmanifest': 'application/manifest+json',
};
const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/') p = '/' + ENTRY;
  const file = path.join(DIR, p);
  if (!file.startsWith(DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({
  executablePath: CHROME, headless: true,
  args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'],
});
let ok = true;
const errors = [];
for (const [w, h] of [[390, 844], [320, 568]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  const page = await ctx.newPage();
  const tag = `${w}x${h}`;
  page.on('pageerror', (e) => errors.push(`${tag}: pageerror ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${tag}: console ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${tag}: HTTP ${r.status()} ${r.url()}`); });
  page.on('requestfailed', (r) => errors.push(`${tag}: requestfailed ${r.url()} ${r.failure()?.errorText}`));
  const check = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + `[${tag}] ` + msg); if (!cond) ok = false; };
  await page.goto(`http://127.0.0.1:${port}/${ENTRY}`, { waitUntil: 'domcontentloaded' });
  await page.locator('#title-screen:not([hidden])').waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  check(await page.locator('.title-screen__title').isVisible(), '标题页显示: ' + (await page.locator('.title-screen__title').textContent()));

  await page.getByRole('button', { name: '开始游戏' }).tap();
  await page.waitForTimeout(500);
  check((await page.locator('#chapter-card:not([hidden])').count()) > 0, '章节标题卡出现');
  await page.locator('#chapter-card').tap();
  await page.waitForTimeout(700);

  let sawChoice = false, steps = 0, sawEnding = false;
  for (let i = 0; i < 500; i++) {
    if (await page.locator('#ending-layer:not([hidden])').count()) { sawEnding = true; break; }
    // 章节卡出现则点击跳过
    if (await page.locator('#chapter-card:not([hidden])').count()) {
      await page.locator('#chapter-card').tap().catch(() => {});
      await page.waitForTimeout(200); continue;
    }
    const choices = page.locator('#choices:not([hidden]) .choice-btn:not([disabled])');
    const n = await choices.count();
    if (n > 0) {
      sawChoice = true;
      await choices.first().tap();
      await page.waitForTimeout(320);
      continue;
    }
    // 点击舞台中部空白处（避开底部控件）
    await page.touchscreen.tap(Math.round(w / 2), Math.round(h * 0.32)).catch(() => {});
    steps++;
    await page.waitForTimeout(120);
  }
  check(sawChoice, `出现选择分支（推进 ${steps} 步）`);
  check(sawEnding, '走到结局层');
  if (sawEnding) {
    await page.waitForTimeout(700);
    const endingTitle = (await page.locator('.ending-layer__title').textContent())?.trim();
    const endingId = await page.locator('#ending-layer').getAttribute('data-ending-id');
    check(!!endingId && !!endingTitle, `结局展示（${endingId} / ${endingTitle}）`);
    // 音频与图片加载完整性
    const imgStats = await page.evaluate(async () => {
      const urls = ['assets/bg/bg_title', 'assets/cg/cg_ending_1', 'assets/char/girl_smile'];
      const out = [];
      for (const u of urls) {
        const exts = u.includes('char') ? ['webp', 'png'] : ['webp', 'jpg'];
        let got = null;
        for (const ext of exts) {
          const el = new Image();
          const src = u + '.' + ext;
          const r = await new Promise((resolve) => { el.onload = () => resolve([src, el.naturalWidth, el.naturalHeight]); el.onerror = () => resolve(null); el.src = src; });
          if (r) { got = r; break; }
        }
        out.push(got || [u, -1, -1]);
      }
      return out;
    });
    check(imgStats.every((x) => x[1] > 0), '关键图片资源可加载 ' + JSON.stringify(imgStats));
    const audioOk = await page.evaluate(async () => {
      const a = new Audio('assets/audio/bgm_daily.mp3');
      return await new Promise((resolve) => {
        a.oncanplaythrough = () => resolve(true);
        a.onerror = () => resolve(false);
        a.load();
        setTimeout(() => resolve(a.readyState >= 2), 3000);
      });
    });
    check(audioOk, '音频资源可加载');
    await page.getByRole('button', { name: '返回标题' }).tap();
    await page.waitForTimeout(500);
    check((await page.locator('#title-screen:not([hidden])').count()) > 0, '可返回标题页');
  }
  const shotDir = path.join(DIR, '..', '_verify');
  fs.mkdirSync(shotDir, { recursive: true });
  await page.screenshot({ path: path.join(shotDir, `${path.basename(DIR)}-${tag}.png`) }).catch(() => {});
  await ctx.close();
}
await browser.close();
server.close();
const relevant = errors.filter((e) => !/favicon/.test(e));
check2(relevant.length === 0, `无 console error / pageerror / 失败请求（实际 ${relevant.length} 条）`);
function check2(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) ok = false; if (!cond) console.log(relevant.join('\n')); }
console.log(ok ? 'VERIFY PASS' : 'VERIFY FAIL');
process.exit(ok ? 0 : 1);
