import { defineConfig } from 'vite';
import path from 'node:path';

// 小红书小工具离线构建：IIFE 经典脚本（无 type=module）、无 fetch、图片走 WebP、音频走本地 MP3
const root = process.cwd();

export default defineConfig({
  base: './',
  publicDir: false,
  define: { __IMG_EXT__: JSON.stringify('webp') },
  build: {
    outDir: 'dist/xhs-build',
    emptyOutDir: true,
    target: 'es2017',
    cssCodeSplit: false,
    lib: {
      entry: path.resolve(root, 'src/main.ts'),
      name: 'SomeDaysWithYou',
      formats: ['iife'],
      fileName: () => 'app.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        assetFileNames: 'assets/[name][extname]',
      },
    },
    assetsInlineLimit: 4096,
    minify: 'esbuild',
    sourcemap: false,
    chunkSizeWarningLimit: 800,
  },
});
