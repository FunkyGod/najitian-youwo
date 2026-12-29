// 构建 TapTap 开发者平台 H5 包（仅此包启用可选激励视频广告）：
// node tools/build-taptap-platform.mjs
// 产物：publish/taptap-platform/najitian-youwo/ 与 publish/taptap-platform/najitian-youwo-h5.zip
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const publishDir = path.join(root, 'publish', 'taptap-platform');
const outRoot = path.join(publishDir, 'najitian-youwo');
const zipPath = path.join(publishDir, 'najitian-youwo-h5.zip');
const buildDir = path.join(dist, 'taptap-build');

// 1) 用 TapTap 专用配置构建（__TAPTAP_ADS__=true）
execFileSync('npx', ['vite', 'build', '--config', 'vite.taptap.config.ts'], {
  cwd: root,
  stdio: 'inherit',
  shell: true,
});

// 2) 压缩图片/音频（若尚不存在则生成）
if (!fs.existsSync(path.join(dist, 'assets-webp'))) {
  execFileSync('python', ['tools/compress-images.py', 'dist/assets-webp', '72'], { cwd: root, stdio: 'inherit' });
}
if (!fs.existsSync(path.join(dist, 'audio-compact'))) {
  // compress-audio.py 需要 dist/assets/audio（来自主版本构建或 public/assets）
  if (!fs.existsSync(path.join(dist, 'assets', 'audio'))) {
    fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
    fs.cpSync(path.join(root, 'public', 'assets', 'audio'), path.join(dist, 'assets', 'audio'), { recursive: true });
  }
  execFileSync('python', ['tools/compress-audio.py'], { cwd: root, stdio: 'inherit' });
}

// 3) 组装包目录（根目录 najitian-youwo/）
if (fs.existsSync(outRoot) && !fs.existsSync(path.join(publishDir, 'najitian-youwo-V-20261227.bak'))) {
  fs.cpSync(outRoot, path.join(publishDir, 'najitian-youwo-V-20261227.bak'), { recursive: true });
}
if (fs.existsSync(zipPath) && !fs.existsSync(path.join(publishDir, 'najitian-youwo-h5-V-20261227.zip'))) {
  fs.copyFileSync(zipPath, path.join(publishDir, 'najitian-youwo-h5-V-20261227.zip'));
}
fs.rmSync(outRoot, { recursive: true, force: true });
fs.mkdirSync(outRoot, { recursive: true });
fs.cpSync(path.join(buildDir, 'assets-hash'), path.join(outRoot, 'assets-hash'), { recursive: true });
fs.cpSync(path.join(dist, 'assets-webp'), path.join(outRoot, 'assets'), { recursive: true });
fs.cpSync(path.join(dist, 'audio-compact'), path.join(outRoot, 'assets', 'audio'), { recursive: true });

let html = fs.readFileSync(path.join(buildDir, 'index.html'), 'utf8');
html = html.replace('</head>', `<script>window.__IMG_EXT__='webp';</script>\n</head>`);
fs.writeFileSync(path.join(outRoot, 'index.html'), html);

// 4) 打包 zip（根目录仅一个文件夹 najitian-youwo/）
fs.rmSync(zipPath, { force: true });
const zipScript = `
import zipfile, os
root = r'${outRoot}'
parent = r'${publishDir}'
zp = r'${zipPath}'
z = zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED, compresslevel=9)
for base, dirs, files in os.walk(root):
    for f in sorted(files):
        p = os.path.join(base, f)
        z.write(p, os.path.relpath(p, parent).replace('\\\\', '/'))
z.close()
`;
execFileSync('python', ['-c', zipScript], { cwd: root, stdio: 'inherit' });

const buf = fs.readFileSync(zipPath);
const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
let count = 0;
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else count++;
  }
};
walk(outRoot);
console.log(`taptap-platform built: ${count} files, ${buf.length} B, sha256 ${sha256}`);
console.log(`zip -> ${zipPath}`);
