import { defineConfig } from 'vite';

// 纯静态站：base 使用相对路径，便于部署到 Cloudflare Pages / 任意子路径。
export default defineConfig({
  base: './',
  define: {
    // 默认（主版本 / TapTap Play / 其它平台）不启用 TapTap 激励视频广告
    __TAPTAP_ADS__: 'false',
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsDir: 'assets-hash',
    sourcemap: false,
    chunkSizeWarningLimit: 600,
  },
  server: {
    port: 5173,
    host: true,
  },
  preview: {
    port: 4173,
    host: true,
  },
});
