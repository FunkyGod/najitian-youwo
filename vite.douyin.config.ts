import { defineConfig } from 'vite';
import path from 'node:path';

const root = process.cwd();

// 抖音小站 Canvas 2D 适配构建（Feed / Detail 双场景分包，离线图片与 MP3 音频）
export default defineConfig({
  base: './',
  publicDir: false,
  build: {
    outDir: 'dist/douyin-build',
    emptyOutDir: true,
    target: 'es2020',
    assetsInlineLimit: 4096,
    minify: 'esbuild',
    sourcemap: false,
    modulePreload: false,
    rollupOptions: {
      input: {
        main: path.resolve(root, 'src/douyin/main.js'),
        'scenes/feed': path.resolve(root, 'src/douyin/scenes/feed.js'),
        'scenes/detail': path.resolve(root, 'src/douyin/scenes/detail.js'),
      },
      output: {
        format: 'es',
        entryFileNames: '[name].js',
        chunkFileNames: 'game/[name]-[hash].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});
