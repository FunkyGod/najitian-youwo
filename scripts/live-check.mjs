#!/usr/bin/env node
/**
 * 线上地址冒烟：node scripts/live-check.mjs [url]
 * 默认检查 https://najitian.funkygod.vip ，390×844 视口：
 * 标题页 → 开始 → 点几屏 → 校验无 console error / 资源 404。
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const URL = process.argv[2] || 'https://najitian.funkygod.vip/';
const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((p) => fs.existsSync(p));

const errors = [];
const failed = [];
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('response', (r) => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); });

const resp = await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
console.log('HTTP', resp.status(), 'title:', await page.title());
await page.waitForSelector('text=开始游戏', { timeout: 15000 });
await page.click('text=开始游戏');
await page.waitForTimeout(2600);
// 推进若干屏，遇到选项点第一个
for (let i = 0; i < 14; i++) {
  const choice = page.locator('button:visible').filter({ hasText: /.{4,}/ });
  const storyChoice = page.locator('[data-choice], .choice-btn, .choices button').first();
  if (await storyChoice.count() && await storyChoice.isVisible().catch(() => false)) {
    await storyChoice.click();
  } else {
    await page.mouse.click(195, 420);
  }
  await page.waitForTimeout(450);
}
const hud = await page.locator('body').innerText();
console.log('advance ok, body length', hud.length, '| chapter label:', (hud.match(/第[一二三四五]章[^\n]*/) || [''])[0]);
console.log('console errors:', errors.length, errors.slice(0, 5));
console.log('failed requests:', failed.length, failed.slice(0, 5));
await browser.close();
process.exit(errors.length || failed.length ? 1 : 0);
