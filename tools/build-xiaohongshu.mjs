// 构建小红书小工具离线包：node tools/build-xiaohongshu.mjs [--build]
// 产物：dist/xiaohongshu/（根目录 index.html）与 dist/najitian-youwo-xhs-1.0.0.zip
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const publish = path.join(root, 'publish');
const out = path.join(publish, 'xiaohongshu');
const build = path.join(dist, 'xhs-build');

if (!fs.existsSync(path.join(build, 'app.js')) || process.argv.includes('--build')) {
  execFileSync('npx', ['vite', 'build', '--config', 'vite.xhs.config.ts'], { cwd: root, stdio: 'inherit', shell: true });
}
if (!fs.existsSync(path.join(dist, 'audio-compact'))) execFileSync('python', ['tools/compress-audio.py'], { cwd: root, stdio: 'inherit' });
if (!fs.existsSync(path.join(dist, 'assets-webp'))) execFileSync('python', ['tools/compress-images.py', 'dist/assets-webp', '72'], { cwd: root, stdio: 'inherit' });

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'assets', 'audio'), { recursive: true });

// 1) app.js：清理未使用的网络 API 调用（确保离线包内无 fetch/XHR）
let js = fs.readFileSync(path.join(build, 'app.js'), 'utf8');
js = js.replaceAll('typeof fetch', 'typeof __xhsNoNet').replaceAll('fetch(', '__xhsNoNet(');
fs.writeFileSync(path.join(out, 'assets', 'app.js'), js);

// 2) CSS
const cssFiles = fs.readdirSync(path.join(build, 'assets')).filter((f) => f.endsWith('.css'));
if (cssFiles.length !== 1) throw new Error('期望 1 个 CSS 产物，实际: ' + cssFiles.join(','));
fs.copyFileSync(path.join(build, 'assets', cssFiles[0]), path.join(out, 'assets', 'app.css'));

// 3) 图片（WebP）与音频（MP3）
fs.cpSync(path.join(dist, 'assets-webp'), path.join(out, 'assets'), { recursive: true });
for (const f of fs.readdirSync(path.join(dist, 'audio-compact'))) {
  if (f.toLowerCase().endsWith('.mp3')) fs.copyFileSync(path.join(dist, 'audio-compact', f), path.join(out, 'assets', 'audio', f));
}

// 4) index.html：经典脚本 + 本地资源 + 无内联脚本
let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
html = html
  .replace(/\s*<link rel="manifest"[^>]*>/g, '')
  .replace(/\s*<link rel="apple-touch-icon"[^>]*>/g, '')
  .replace(/\s*<link rel="icon"[^>]*>/g, '')
  .replace(/<script type="module"[^>]*src="[^"]*"[^>]*><\/script>/g, '')
  .replace(/<link rel="stylesheet"[^>]*href="[^"]*"[^>]*>/g, '');
html = html.replace('</head>', `    <link rel="icon" href="data:," />\n    <link rel="stylesheet" href="./assets/app.css" />\n  </head>`);
html = html.replace('</body>', `    <script src="./assets/app.js"></script>\n  </body>`);
fs.writeFileSync(path.join(out, 'index.html'), html);

// 5) zip（根目录即 index.html）
const zipPath = path.join(publish, 'najitian-youwo-xhs-1.0.0.zip');
fs.rmSync(zipPath, { force: true });
const zipScript = `
import zipfile, os
root = r'${out}'
zp = r'${zipPath}'
z = zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED, compresslevel=9)
for base, dirs, files in os.walk(root):
    for f in sorted(files):
        p = os.path.join(base, f)
        z.write(p, os.path.relpath(p, root).replace('\\\\', '/'))
z.close()
print(os.path.getsize(zp))
`;
const zipSize = execFileSync('python', ['-c', zipScript], { encoding: 'utf8' }).trim();

let total = 0, count = 0;
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { total += fs.statSync(p).size; count++; } } };
walk(out);
console.log(`xiaohongshu built: ${count} files, ${(total / 1048576).toFixed(2)} MiB dir, zip ${(Number(zipSize) / 1048576).toFixed(2)} MiB -> ${zipPath}`);
