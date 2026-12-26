# 那几天，有我 · Some Days, With You

竖屏图文剧情 + 选择分支 H5 游戏。男生**林小满**第一次在女朋友**苏晴**经期那几天照顾她——温暖、日常、真诚、不油腻。玩家以第一人称做出一个个小选择，决定这段关系的温度，走向 4 个结局。

纯前端静态站：Vite + TypeScript + 原生 DOM/CSS（无框架），无后端、无登录，手机竖屏即点即玩。

## 在线试玩与源码

- 在线试玩（H5 竖屏）：https://najitian.funkygod.vip
- 源码（MIT）：https://github.com/FunkyGod/najitian-youwo
- 发布记录与验收：`docs/PUBLISHING.md`

### 实机截图

| 标题页 | 选择分支 | 结局 | 图鉴 |
|---|---|---|---|
| ![标题页](docs/screenshots/01-title.png) | ![选择分支](docs/screenshots/03-story.png) | ![结局](docs/screenshots/04-ending.png) | ![图鉴](docs/screenshots/05-gallery.png) |

## 玩法

- 点击 / 触摸屏幕任意处推进剧情；台词逐字显示，打字中点击立即显示全文。
- 遇到选择时点击选项；选择会悄悄改变两个隐藏数值 **关心值 `care`** 与 **信任值 `trust`**，并可能记录 `flags`、先弹出一句即时反馈（`reply`）。
- 第五章末尾进入 `ending_gate`，按数值依次判定 4 个结局：

| 顺序 | 结局 | 条件 |
|---|---|---|
| 1 | `end_gentle` 满分男友 · 温柔守护 | care ≥ 70 且 trust ≥ 60 |
| 2 | `end_sincere` 笨拙但真诚 | care ≥ 50 且 trust ≥ 40 |
| 3 | `end_learning` 渐入佳境 | care ≥ 30 |
| 4 | `end_chaos` 手忙脚乱 | 其余 |

- 每次进入新节点自动存档到 `localStorage`（键 `bgtcg_save_v1`）。标题页有存档时可「继续游戏」；到达结局后该结局写入「结局图鉴」（4 格，未解锁显示 ？）。
- 右上角菜单：显示 / 隐藏数值、重新开始、返回标题。地址后加 `?debug=1` 也会显示数值与当前节点 id。
- 首次点击 / 触摸 / 按键后才尝试播放 BGM；页面失焦或切后台时暂停音乐。
- 资源缺失自动降级：图片回退到 `public/assets/placeholder.jpg` 或隐藏立绘，音频失败静默处理，不报错。
- 横屏手机会提示「请将手机竖屏使用」；`prefers-reduced-motion` 下减少动效、台词直接显示全文。

## 目录结构

```
game_boy_take_care_of_girl/
├─ index.html                 页面骨架（舞台各层 DOM）
├─ package.json / vite.config.ts / tsconfig.json
├─ src/
│  ├─ main.ts                 入口与状态机（title / chapter / story / ending / gallery）
│  ├─ engine/
│  │  ├─ types.ts             Story / Node / Choice / Ending / 资源 key 白名单
│  │  ├─ game.ts              纯逻辑：数值累加、flags、选择跳转、ending_gate 判定、状态序列化
│  │  └─ save.ts              localStorage 读写（bgtcg_save_v1，带版本号与容错）
│  ├─ ui/
│  │  ├─ stage.ts             背景 crossfade、立绘、对话框、选项、数值面板、章节卡、标题/结局/图鉴/菜单
│  │  ├─ typewriter.ts        逐字显示，点击立即显示全文
│  │  └─ audio.ts             BGM / SFX 管理，缺失静默降级，失焦暂停
│  ├─ story/
│  │  ├─ story.json           正式剧本（编剧产出，82 节点 / 5 章 / 4 结局）
│  │  └─ fallback.json        最小可玩兜底样例（story.json 缺失时自动使用）
│  └─ styles.css              9:16 舞台、响应式、安全区、横屏提示、减少动效
├─ public/assets/
│  ├─ bg/*.jpg                背景 1080×1920
│  ├─ char/*.png              立绘透明 PNG
│  ├─ cg/*.jpg                结局 CG
│  ├─ audio/*.mp3             BGM / SFX
│  ├─ ui/                     UI 素材目录（当前由 CSS 内联实现）
│  └─ placeholder.jpg         加载失败兜底占位图
├─ scripts/
│  ├─ check-story.mjs         剧本校验（结构错误退出码 1；资源缺失仅警告）
│  └─ e2e.mjs                 playwright-core + 本机 Chrome 冒烟测试
├─ tests/                     vitest 单测（gate 边界、数值、flags、存档、选择跳转）
├─ docs/                      规格文档、开发笔记、E2E 截图（docs/screenshots/）
└─ dist/                      构建产物（npm run build 生成）
```

## 快速开始

环境：Node ≥ 22（开发时使用 Node v22.13.0 / npm 11）。

```bash
npm install        # 安装依赖
npm run dev        # 本地开发，默认 http://localhost:5173
npm run build      # 类型检查 + 生产构建，输出 dist/
npm run preview    # 预览 dist/
```

## 测试与校验

```bash
npm test             # vitest 单测（49 项）
npm run check:story  # 剧本校验：结构 / 可达性 / 文本长度 / key 白名单 / 资源存在性
npm run test:e2e     # 可选：390×844 视口走一条路径到结局，无 console error，截图存 docs/screenshots/
```

- `check-story.mjs` 默认校验 `src/story/story.json`；若该文件尚未就位会回退校验 `fallback.json` 并给出警告。也可用 `node scripts/check-story.mjs --file <path>` 指定文件。资源缺失只警告，结构错误退出码为 1。
- `test:e2e` 使用 `playwright-core` 驱动本机 Chrome（默认 `C:/Program Files/Google/Chrome/Application/chrome.exe`，可用环境变量 `CHROME_PATH` 覆盖），自动挑选空闲端口启动 `vite preview`；找不到浏览器或未安装 playwright-core 时跳过（退出码 0）。

## 剧本数据

格式契约见 `docs/story-spec.md`，引擎按该格式实现：

- 节点类型：`say` / `choice` / `ending_gate` / `ending`；所有 `next` 指向存在的节点（`ending.next` 为 `null`）。
- 资源字段只写逻辑 key（如 `bg_kitchen`、`girl_smile`、`cg_ending_1`、`bgm_warm`），引擎自动拼接 `assets/{bg|char|cg|audio}/{key}.{jpg|png|mp3}`。
- 章节切换由 `meta.chapters` 自动弹出标题卡，无需在节点里写。
- `say` / `choice` 的 `sfx`、`bgm` 可选；`choice.reply` 会先显示一句反馈再继续；`say.wait`（毫秒）表示文字显示完后自动推进的延迟。
- 替换剧本：编辑 `src/story/story.json` 后重新 `npm run check:story && npm run build` 即可。`fallback.json` 仅在 `story.json` 缺失或结构不可用时兜底。

## 资源替换

美术 / 音乐资源按 `docs/art-brief.md` 与 `docs/story-spec.md` 第 5 节的命名放入：

- 背景：`public/assets/bg/{key}.jpg`
- 立绘：`public/assets/char/{key}.png`（透明底）
- 结局 CG：`public/assets/cg/{key}.jpg`
- 音频：`public/assets/audio/{key}.mp3`
- 兜底占位图：`public/assets/placeholder.jpg`

无需改代码；缺失的文件会自动回退占位图或静默静音。

## 部署

纯静态站点，`npm run build` 后把 `dist/` 部署到任意静态托管即可。

**Cloudflare Pages**（已上线 https://najitian.funkygod.vip ）：

- 项目 `najitian-youwo`，连接 GitHub `FunkyGod/najitian-youwo` 的 `main` 分支自动构建
- 构建命令：`npm run build`
- 输出目录：`dist`
- 环境变量：`NODE_VERSION=22`
- 自定义域：`najitian.funkygod.vip`（CNAME → `najitian-youwo.pages.dev`，proxied）
- `vite.config.ts` 使用 `base: './'`，可部署在根路径或任意子路径；无前端路由，不需要 SPA 回退规则。
- 线上冒烟：`node scripts/live-check.mjs [url]`

发布记录见 `docs/PUBLISHING.md`。

## 调试与无障碍

- `?debug=1`：默认显示数值面板，章节标签附带当前节点 id（如 `第一章 · 清晨的电话 · ch1_05`）。
- 所有按钮为原生 `<button>`，可键盘操作：`Enter` / `空格` 推进，`Esc` 关闭菜单；图片带 `alt`；弹窗带 `aria` 标注。
- 安全区：`viewport-fit=cover` + `env(safe-area-inset-*)` 适配刘海屏与底部指示条。
- 视觉规格：设计稿 1080×1920（9:16）；桌面居中带圆角阴影，手机竖屏铺满 100dvh。
