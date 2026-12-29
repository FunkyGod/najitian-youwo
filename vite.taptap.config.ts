import { defineConfig } from 'vite';
import path from 'node:path';

// TapTap 开发者平台 H5 专用构建：仅此构建启用可选激励视频入口与真实 SDK 广告代码。
export default defineConfig({
  base: './',
  publicDir: false,
  define: {
    __TAPTAP_ADS__: 'true',
  },
  resolve: {
    alias: [
      {
        find: /^\.\/ui\/extraFeature$/,
        replacement: path.resolve(process.cwd(), 'src/ui/extraFeatureTapTap.ts'),
      },
    ],
  },
  build: {
    target: 'es2020',
    outDir: 'dist/taptap-build',
    emptyOutDir: true,
    assetsDir: 'assets-hash',
    sourcemap: false,
    chunkSizeWarningLimit: 600,
  },
});
