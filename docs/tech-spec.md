# 《那几天，有我》— 技术规格书（Tech Spec v1.0）

## 1. 目标

纯前端静态站，手机竖屏浏览器即点即玩。Vite + TypeScript + 原生 DOM/CSS（不引入框架，包体小、加载快）。无后端、无登录。

## 2. 目录结构

```
game_boy_take_care_of_girl/
├─ index.html
├─ package.json
├─ vite.config.ts
├─ tsconfig.json
├─ src/
│  ├─ main.ts            入口：状态机（title / chapter / story / ending / gallery）
│  ├─ engine/
│  │  ├─ types.ts        Story / Node / Choice / Ending 类型
│  │  ├─ game.ts         纯逻辑：当前节点、数值、flags、选择、ending_gate 判定、存档序列化
│  │  └─ save.ts         localStorage 读写（键：bgtcg_save_v1，含版本号与容错）
│  ├─ ui/
│  │  ├─ stage.ts        背景/立绘/对话框/选项/数值条/章节卡 的 DOM 渲染与切换
│  │  ├─ typewriter.ts   逐字显示，点击立即显示全文
│  │  └─ audio.ts        音乐/音效管理：缺失自动静音降级，不报错
│  ├─ story/story.json   剧本数据（编剧产出，见 docs/story-spec.md）
│  └─ styles.css         9:16 舞台、响应式、安全区、竖屏提示
├─ public/
│  ├─ assets/bg/*.jpg
│  ├─ assets/char/*.png
│  ├─ assets/cg/*.jpg
│  ├─ assets/audio/*.mp3
│  └─ assets/placeholder.jpg
├─ scripts/
│  ├─ check-story.mjs    剧本校验：next 有效 / 无孤立节点 / 4 结局可达 / 文本长度 / 引用资源存在
│  └─ e2e.mjs            （可选）playwright-core + 本机 Chrome 冒烟
├─ tests/                vitest 单测（game.ts 逻辑、存档、gate 判定）
├─ docs/
└─ dist/                 构建产物
```

## 3. 画面与交互

- 舞台：设计稿 1080×1920 比例（9:16）。手机竖屏铺满（100dvh），桌面居中显示 9:16 带圆角与阴影。`viewport-fit=cover` + `env(safe-area-inset-*)`。
- 层级（由下到上）：背景图（crossfade 400ms）→ 角色立绘（底部对齐、淡入淡出/轻微上浮）→ 渐暗遮罩 → 对话框（毛玻璃/暖色半透明卡片，底部 28–32% 高）→ 选项列表 → 顶部状态（章节名、菜单按钮）→ 章节标题卡 → 结局层。
- 交互：点击/触摸任意处推进；打字机 18–28ms/字；打字中点击 = 立即出全文；选项出现后点击选项生效并短暂高亮；选择后若有 `reply` 则先显示一句反馈再继续。
- 数值：默认隐藏；右上角菜单可开启「显示数值」（调试用 `?debug=1` 也显示）。
- 存档：每次进入新节点自动存 `{nodeId, care, trust, flags, unlockedEndings, ts}`；标题页有「继续游戏」（有存档时）；结局解锁写入 `unlockedEndings`，标题页/结局页可查看「结局图鉴」（4 格，未解锁显示 ？）。
- 首次点击/触摸后才尝试播放 BGM（浏览器自动播放策略）；页面失焦暂停音乐。
- 资源缺失兜底：背景/立绘/CG 加载失败显示 `placeholder.jpg` 或隐藏立绘；音频失败静默。
- 结局页：CG 全屏 + 结局标题 + 描述 + 最终数值 + 「再玩一次 / 返回标题 / 查看图鉴」。
- 无障碍：按钮用 `<button>`，图片 alt，`prefers-reduced-motion` 时减少动效。

## 4. 剧本校验脚本 `scripts/check-story.mjs`

`node scripts/check-story.mjs` 必须检查并打印：
- JSON 结构合法、meta.start 存在
- 所有 next 指向存在的节点
- 从 start BFS 可达所有节点（无孤立节点）
- 所有 `ending` 节点至少有一条从 start 到达的路径
- 每个 say/choice 节点有 bg，text 长度 ≤ 60（choice 的 text ≤ 60，选项 ≤ 22）
- bg / portrait / cg / sfx / bgm 引用的 key 在允许清单内
- 引用的 public 资源文件存在（`public/assets/...`），缺失只警告不失败（美术可能稍后交付）
- 退出码：结构错误为 1，仅资源缺失警告为 0

## 5. 测试

- `npm test`（vitest）：gate 判定 4 结局边界、数值累加、存档序列化/容错、选择跳转。
- `npm run build`：`tsc --noEmit && vite build` 必须通过。
- 可选 `npm run test:e2e`：用 playwright-core 驱动本机 Chrome（`C:/Program Files/Google/Chrome/Application/chrome.exe`）打开 `dist` 预览，模拟 390×844 视口走完一条路径到结局，断言无 console error、截图存 `docs/screenshots/`。

## 6. 构建与部署

- `npm run build` 产出 `dist/`。
- 部署目标：Cloudflare Pages（静态）。构建完成后由 Lead/发布负责人执行部署，并把地址写入 `docs/PUBLISHING.md`。
- 资源体积目标：首屏（title bg + 必要脚本）< 1.5MB；全部图片资源 < 8MB。
