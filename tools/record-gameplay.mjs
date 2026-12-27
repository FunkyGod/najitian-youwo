// 录制约 22 秒真实游戏画面（780x1688，无浏览器 UI），供 TapTap 实机录屏上传。
// 用法: node tools/record-gameplay.mjs <站点目录> [输出帧目录]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const DIR = path.resolve(process.argv[2] || 'publish/taptap-platform/najitian-youwo');
const OUT = path.resolve(process.argv[3] || 'publish/taptap-platform/video-frames');
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.join(DIR, p);
  if (!file.startsWith(DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--mute-audio', '--hide-scrollbars', '--disable-background-timer-throttling'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'domcontentloaded' });
await page.locator('#title-screen:not([hidden])').waitFor({ timeout: 15000 });
await sleep(500);

const cdp = await ctx.newCDPSession(page);
const frames = [];
let done = false;
cdp.on('Page.screencastFrame', async (ev) => {
  try {
    if (!done) frames.push({ t: ev.metadata.timestamp, buf: Buffer.from(ev.data, 'base64') });
    await cdp.send('Page.screencastFrameAck', { sessionId: ev.sessionId });
  } catch {}
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 780, maxHeight: 1688, everyFrame: true });
const t0 = Date.now();
await sleep(800);
// 开始游戏
await page.getByRole('button', { name: '开始游戏' }).tap();
await sleep(650);
// 跳过章节卡
if (await page.locator('#chapter-card:not([hidden])').count()) { await page.locator('#chapter-card').tap(); await sleep(450); }

const tapStage = () => page.touchscreen.tap(195, 300).catch(() => {});
// 推进到第一次选择（每屏约 0.8s，让打字机展示）
for (let i = 0; i < 25; i++) {
  if (Date.now() - t0 > 15000) break;
  if (await page.locator('#choices:not([hidden]) .choice-btn:not([disabled])').count()) break;
  if (await page.locator('#chapter-card:not([hidden])').count()) { await page.locator('#chapter-card').tap().catch(() => {}); await sleep(250); continue; }
  await tapStage();
  await sleep(650);
}
// 展示选择并点第一个
if (await page.locator('#choices:not([hidden]) .choice-btn').count()) {
  await sleep(900);
  await page.locator('#choices:not([hidden]) .choice-btn').first().tap().catch(() => {});
  await sleep(900);
  // 选择后的回复/推进
  for (let i = 0; i < 5; i++) {
    if (Date.now() - t0 > 18500) break;
    if (await page.locator('#ending-layer:not([hidden])').count()) break;
    if (await page.locator('#choices:not([hidden]) .choice-btn:not([disabled])').count()) break;
    await tapStage();
    await sleep(520);
  }
}
// 展示菜单与数值面板（约 1.4s）
if (Date.now() - t0 < 19500) {
  const menuBtn = page.locator('#menu-btn');
  if (await menuBtn.isVisible().catch(() => false)) {
    await menuBtn.tap().catch(() => {});
    await sleep(450);
    const showStats = page.getByRole('button', { name: '显示数值' });
    if (await showStats.count()) { await showStats.tap().catch(() => {}); await sleep(900); }
    const cont = page.getByRole('button', { name: '继续故事' });
    if (await cont.count()) { await cont.tap().catch(() => {}); await sleep(400); }
  }
}
// 继续推进剧情直至满 22.2s
while (Date.now() - t0 < 22200) {
  if (await page.locator('#chapter-card:not([hidden])').count()) await page.locator('#chapter-card').tap().catch(() => {});
  else if (await page.locator('#choices:not([hidden]) .choice-btn:not([disabled])').count()) await page.locator('#choices:not([hidden]) .choice-btn:not([disabled])').first().tap().catch(() => {});
  else await tapStage();
  await sleep(600);
}
done = true;
await sleep(300);
await cdp.send('Page.stopScreencast').catch(() => {});
await sleep(200);
await browser.close();
server.close();

const meta = [];
let prev = null;
for (let i = 0; i < frames.length; i++) {
  const f = frames[i];
  if (prev === null) prev = f.t;
  const dur = Math.max(0.01, Math.min(0.5, f.t - prev));
  prev = f.t;
  const name = `frame_${String(i).padStart(4, '0')}.jpg`;
  fs.writeFileSync(path.join(OUT, name), f.buf);
  meta.push({ name, dur });
}
const total = meta.reduce((a, b) => a + b.dur, 0);
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({ total, count: meta.length, meta }, null, 1));
const lines = [];
for (const m of meta) { lines.push(`file '${m.name}'`); lines.push(`duration ${m.dur.toFixed(4)}`); }
lines.push(`file '${meta[meta.length - 1].name}'`);
fs.writeFileSync(path.join(OUT, 'list.txt'), lines.join('\n') + '\n');
console.log(JSON.stringify({ frames: meta.length, seconds: +total.toFixed(2), errors }));
