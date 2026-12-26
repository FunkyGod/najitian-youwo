# 《那几天，有我》发布记录（Publishing）

> 更新：2026-12-27

## 线上地址

- **自定义域**：https://najitian.funkygod.vip
- **Cloudflare Pages 默认域**：https://najitian-youwo.pages.dev
- **源码仓库（MIT）**：https://github.com/FunkyGod/najitian-youwo

## 平台状态

| 平台 | 状态 | 说明 |
|---|---|---|
| Cloudflare Pages（H5 竖屏网页版） | ✅ 已上线 | 项目 `najitian-youwo`，连接 GitHub `FunkyGod/najitian-youwo` 的 `main` 分支自动构建（构建命令 `npm run build`，输出目录 `dist`，`NODE_VERSION=22`）；自定义域 `najitian.funkygod.vip`（CNAME → `najitian-youwo.pages.dev`，proxied）；首次部署 `2e97f386`（提交 `aa245d8`），构建/部署各阶段均 success |
| GitHub | ✅ 已开源 | https://github.com/FunkyGod/najitian-youwo （MIT，作者 FunkyGod） |

## 上线验收

- `curl -I https://najitian.funkygod.vip/` → HTTP 200，`text/html; charset=utf-8`，`<title>那几天，有我</title>`
- 关键资源 200：`assets/bg/bg_title.jpg`（452,737B，image/jpeg）、`assets/char/girl_pain.png`（172,725B，image/png）、`assets/audio/bgm_daily.mp3`（614,817B，audio/mpeg）
- `node scripts/live-check.mjs`（390×844 真实 Chrome 无头）：HTTP 200 → 标题页 → 开始游戏 → 推进 14 步（自动选择选项）→ 章节标签显示「第一章 · 清晨的电话」，**console error 0 / 失败请求 0**

## 本地验证（构建前）

- `npm run check:story`：0 错误、2 条警告（两处 `care=-6` 略超建议范围 -5~+10，属设计内），82 节点全部可达，4 个结局均可到达
- `npm test`：49/49 通过（gate 边界、数值累加、flags、存档序列化/容错、选择跳转）
- `npm run build`：通过（`dist/index.html` 4.68KB、JS 53.6KB gzip 16.6KB、CSS 17.2KB gzip 4.3KB）
- `npm run test:e2e`：22 项断言全部通过，0 console error，截图 8 张在 `docs/screenshots/`

## 更新方式

推送到 GitHub `main` 分支即可触发 Cloudflare Pages 自动构建与部署；或通过 Cloudflare API 手动触发部署（`POST /accounts/{account_id}/pages/projects/najitian-youwo/deployments`）。

## 备注

- 原始大图（86MB）保留在本地 `assets/art/`，未入 Git；Web 成品在 `public/assets/`（约 12MB）。
- 本项目仅交付 H5 竖屏网页版；抖音/小红书/其他平台适配按后续需要再加。
