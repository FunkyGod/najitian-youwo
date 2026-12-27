// 构建抖音小站工程：node tools/build-douyin.mjs [--build]
// 产物：publish/douyin/（工程目录，check/pack 用）
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const build = path.join(dist, 'douyin-build');
const out = path.join(root, 'publish', 'douyin');

if (!fs.existsSync(path.join(build, 'main.js')) || process.argv.includes('--build')) {
  execFileSync('npx', ['vite', 'build', '--config', 'vite.douyin.config.ts'], { cwd: root, stdio: 'inherit', shell: true });
}
if (!fs.existsSync(path.join(dist, 'audio-compact'))) execFileSync('python', ['tools/compress-audio.py'], { cwd: root, stdio: 'inherit' });

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'scenes'), { recursive: true });
fs.mkdirSync(path.join(out, 'game'), { recursive: true });
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });
fs.mkdirSync(path.join(out, 'assets', 'audio'), { recursive: true });

// 1) 构建产物
fs.copyFileSync(path.join(build, 'main.js'), path.join(out, 'main.js'));
fs.copyFileSync(path.join(build, 'scenes', 'feed.js'), path.join(out, 'scenes', 'feed.js'));
fs.copyFileSync(path.join(build, 'scenes', 'detail.js'), path.join(out, 'scenes', 'detail.js'));
for (const f of fs.readdirSync(path.join(build, 'game'))) {
  fs.copyFileSync(path.join(build, 'game', f), path.join(out, 'game', f));
}

// 2) SDK 与模板布局工具
const vendor = path.join(root, 'vendor', 'douyin');
fs.copyFileSync(path.join(vendor, 'douyin-interact-bridge-sdk.js'), path.join(out, 'douyin-interact-bridge-sdk.js'));
fs.copyFileSync(path.join(vendor, 'safe-layout.js'), path.join(out, 'safe-layout.js'));
fs.copyFileSync(path.join(vendor, 'pointer-coordinates.js'), path.join(out, 'pointer-coordinates.js'));

// 3) 图片（JPG/PNG，禁止 webp）与压缩 MP3（禁止 ogg）
execFileSync('python', ['tools/compress-images-douyin.py', path.join(out, 'assets')], { cwd: root, stdio: 'inherit' });
for (const f of fs.readdirSync(path.join(dist, 'audio-compact'))) {
  if (f.toLowerCase().endsWith('.mp3')) fs.copyFileSync(path.join(dist, 'audio-compact', f), path.join(out, 'assets', 'audio', f));
}

// 4) 中文字体子集
execFileSync('python', ['tools/make-douyin-fonts.py'], { cwd: root, stdio: 'inherit' });
// 移除字符清单（只保留字体文件）
try { fs.rmSync(path.join(out, 'fonts', 'chars.txt'), { force: true }); } catch (e) {}

// 5) openplay.json
fs.writeFileSync(path.join(out, 'openplay.json'), JSON.stringify({
  detailEntry: 'scenes/detail.js',
  orientation: 'portrait',
  feedOrientation: 'portrait',
  customDetailEntryButton: true,
}, null, 2) + '\n');

// 6) index.html
const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
  <meta name="openplay-orientation" content="portrait">
  <meta name="theme-color" content="#F5EBDC">
  <title>那几天，有我</title>
  <style>
    html, body { margin: 0; height: 100%; width: 100%; overflow: hidden; background: #F5EBDC; touch-action: none; -webkit-user-select: none; user-select: none; }
    canvas#game { display: block; width: 100%; height: 100%; touch-action: none; }
  </style>
  <script src="douyin-interact-bridge-sdk.js"></script>
</head>
<body>
  <canvas id="game" aria-label="那几天，有我"></canvas>
  <script type="module" src="main.js"></script>
</body>
</html>
`;
fs.writeFileSync(path.join(out, 'index.html'), html);

let total = 0, count = 0;
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else { total += fs.statSync(p).size; count++; }
  }
};
walk(out);
console.log(`douyin project built: ${count} files, ${(total / 1048576).toFixed(2)} MiB -> ${out}`);
