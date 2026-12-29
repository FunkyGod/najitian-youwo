// 本地验证 TapTap H5 包的可选激励视频入口：无 SDK 降级 / 完整观看发奖 / 提前关闭不发奖 / 主线不受影响
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'publish', 'taptap-platform', 'najitian-youwo');
const chromePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((p) => p && fs.existsSync(p));
if (!chromePath) { console.log('NO_BROWSER'); process.exit(0); }

const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let file = path.join(DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(DIR)) { res.writeHead(403); res.end(); return; }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ executablePath: chromePath, headless: true });
const results = [];
async function newPage(mockScript) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  if (mockScript) await ctx.addInitScript(mockScript);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('#title-screen:not([hidden])');
  return { ctx, page, errors };
}
const adBtn = '.title-screen__extra-btn';

// 1) 无 SDK 降级：提示不可播放，不弹错、不阻塞主线
{
  const { ctx, page, errors } = await newPage();
  const label = await page.textContent(adBtn);
  await page.click(adBtn);
  await page.waitForTimeout(120);
  const toast = await page.textContent('#toast');
  await page.click('.title-screen__actions .btn--primary');
  await page.waitForTimeout(350);
  const inStory = await page.isVisible('#chapter-card') || await page.isVisible('#dialogue');
  results.push({ scenario: 'no-sdk', label, toast, mainStoryWorks: inStory, errors });
  await ctx.close();
}
// 2) 完整观看发奖：isEnded=true → 展示贴士、持久化今日已领取
{
  const mock = `window.tap={createRewardedVideoAd(opts){window.__adOpts=opts;let close;let err;return{load(){return Promise.resolve()},show(){setTimeout(()=>close&&close({isEnded:true}),10);return Promise.resolve()},onClose(f){close=f},onError(f){err=f}}}};`;
  const { ctx, page, errors } = await newPage(mock);
  await page.click(adBtn);
  await page.waitForSelector('.title-screen__extra-note');
  const note = await page.textContent('.title-screen__extra-note');
  const stored = await page.evaluate(() => localStorage.getItem('najitian_taptap_daily_tip_v1'));
  const opts = await page.evaluate(() => window.__adOpts);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('#title-screen:not([hidden])');
  const labelAfter = await page.textContent(adBtn);
  results.push({ scenario: 'rewarded', opts, note, stored: !!stored, labelAfter, errors });
  await ctx.close();
}
// 3) 提前关闭不发奖
{
  const mock = `window.tap={createRewardedVideoAd(){let close;return{load(){return Promise.resolve()},show(){setTimeout(()=>close&&close({isEnded:false}),10);return Promise.resolve()},onClose(f){close=f},onError(){}}}};`;
  const { ctx, page, errors } = await newPage(mock);
  await page.click(adBtn);
  await page.waitForTimeout(150);
  const toast = await page.textContent('#toast');
  const stored = await page.evaluate(() => localStorage.getItem('najitian_taptap_daily_tip_v1'));
  results.push({ scenario: 'cancelled', toast, stored, errors });
  await ctx.close();
}
// 4) SDK 加载失败降级
{
  const mock = `window.tap={createRewardedVideoAd(){return{load(){return Promise.reject({errno:'1004',errMsg:'no fill'})},show(){return Promise.resolve()},onClose(){},onError(f){}}}};`;
  const { ctx, page, errors } = await newPage(mock);
  await page.click(adBtn);
  await page.waitForTimeout(150);
  const toast = await page.textContent('#toast');
  const stored = await page.evaluate(() => localStorage.getItem('najitian_taptap_daily_tip_v1'));
  results.push({ scenario: 'load-failed', toast, stored, errors });
  await ctx.close();
}

await browser.close();
server.close();
fs.writeFileSync(path.join(ROOT, 'publish', 'taptap-platform', 'ads-local-verify.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
