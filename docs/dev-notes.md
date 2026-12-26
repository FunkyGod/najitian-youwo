# 开发笔记（程序）

> 对应规格：`docs/tech-spec.md`、`docs/story-spec.md`、`docs/art-brief.md`（三份规格未修改）。

## 实现要点

### 状态机与流程（`src/main.ts`）

- 模式：`title → chapter → typing/say/choice → transition/reply → ending`，图鉴与菜单为覆盖层。
- 每次进入新节点：更新 `state.nodeId` → 写存档 → 渲染章节卡（章节变化时）→ 渲染背景 / 立绘 / 对话或选项。
- 每次流程切换递增 `flowToken`；所有 `await`（章节卡、打字机、选项高亮延迟、reply）之后校验 token，避免快速点击 / 菜单跳转导致的串场。
- `ending_gate` 不直接展示，按 `rules` 顺序判定后立即进入对应 `ending` 节点。
- `choice` 节点：先打字显示 prompt，全文显示后弹出选项；点击后高亮 260ms，若有 `reply` 则先用旁白样式显示反馈、点击后继续，否则直接进入下一节点。
- `say.wait`（毫秒）：文字显示完后自动推进；玩家点击会取消自动计时。
- 结局节点：写入 `unlockedEndings` 并保存，展示 CG + 标题 + 描述 + 最终数值 + 再玩一次 / 返回标题 / 查看图鉴。
- 结局后的存档 `nodeId` 指向结局节点，标题页据此不再显示「继续游戏」，但解锁进度保留在存档中。

### 存档（`src/engine/save.ts` / `game.ts`）

- 键：`bgtcg_save_v1`；结构：`{ version: 1, nodeId, care, trust, flags, unlockedEndings, ts }`。
- `sanitizeSave` 逐字段校验（版本、nodeId 非空、数值有限、数组过滤非字符串并去重）；损坏 JSON、旧版本、字段类型错误均返回 `null`。
- `localStorage` 不可用（隐私模式 / 配额满 / Node 环境）时静默降级：`loadSave → null`，`writeSave → false`。
- `restoreState` 额外校验 `nodeId` 存在于当前剧本，并过滤不在 `story.endings` 中的解锁 id。

### 兜底剧本

- 通过 `import.meta.glob('./story/*.json', { eager: true })` 加载：`story.json` 存在且通过最小结构检查时使用它，否则使用 `fallback.json`（9 节点，含 `gate_final` 与 4 个结局，4 结局全部可达）。
- 本次开发过程中编剧已交付正式 `src/story/story.json`（82 节点 / 14 选择点 / 30 处 reply / 5 章 / 4 结局），构建时打包的是正式剧本；`fallback.json` 保留作为缺失时的兜底。

### 画面与交互（`src/ui/stage.ts` + `src/styles.css`）

- 舞台：`min(100vw, 100dvh * 9/16)`；手机竖屏（`max-width: 640px` 且 portrait）铺满 `100dvh` 并去掉圆角；桌面居中带圆角阴影。
- 背景：双缓冲 `.bg-img` 交替 `active`，`opacity` 过渡 400ms；首屏加载中显示暖色渐变占位层；加载失败回退 `placeholder.jpg`。
- 立绘：`bottom: 24%` 位于对话框上方，淡入 + 上浮 16px；加载失败隐藏。
- 对话框：底部安全区上方，`min-height: clamp(140px, 21dvh, 190px)`；毛玻璃暖色卡片；说话人标签在「旁白 / 空」时隐藏。
- 选项位于对话框上方（同一底部弹性列），出现时逐个上浮；选中项高亮、其余变暗并禁用。
- 章节卡：`meta.chapters` 标题 + 副标题，2.6s 自动消失，点击可跳过；`prefers-reduced-motion` 下缩短。
- 结局图鉴：固定顺序 `end_gentle / end_sincere / end_learning / end_chaos`，2×2 网格；已解锁显示 CG + 标题，未解锁显示「？」+ 尚未解锁。
- 音频：`AudioManager` 首次交互解锁；同曲不重启；缺失 / 播放被拒静默；页面隐藏或失焦暂停、恢复后继续。
- 横屏提示：`(orientation: landscape) and (max-height: 540px)` 显示全屏提示。
- 减少动效：CSS 媒体查询把动画 / 过渡压到 0.001ms；打字机直接显示全文；章节卡停留缩短为 1.4s。

## 校验与测试结果

- `npm test`：2 个测试文件、49 项通过（gate 4 结局边界、数值累加、flags 去重、reply 空值、选择跳转、存档序列化 / 容错、fallback 4 结局路径可达）。
- `npm run check:story`：正式 `story.json` 82 节点全部可达，0 错误、2 条警告（`ch1_06` 与 `ch4_03` 各有一个选项 `care: -6`，超出规格建议范围 -5 ~ +10；未改动编剧文件，仅提示）。资源引用全部存在。
- `npm run build`：`tsc --noEmit` + `vite build` 通过；产物 JS ≈ 53.5KB（gzip 16.6KB）、CSS ≈ 17KB（gzip 4.3KB）、index.html ≈ 4.7KB。
- `npm run test:e2e`：22 项断言全部通过，0 条 console error / pageerror；截图 8 张存于 `docs/screenshots/`。E2E 自动挑选空闲端口（4291–4295）启动 `vite preview`，避免与本机其他任务占用的 4173 冲突。

## 已知风险 / 待跟进

1. **资源体积**：`public/assets/` 当前约 12MB（背景 10 张 ≈ 4.9MB、CG 4 张 ≈ 2.1MB、立绘 10 张 ≈ 1.6MB、音频 12 个 ≈ 3.4MB），超过 tech-spec「全部图片 < 8MB」的目标；图片本身合计约 8.6MB。需要美术 / 音乐侧压缩，程序侧不改代码即可替换。
2. **effects 范围**：正式剧本有 2 处 `care: -6`，`check-story` 仅警告不失败；若需严格符合 -5 ~ +10，由编剧调整 `story.json`。
3. **BGM 自动播放**：桌面端首次点击前的 BGM 处于等待状态，首次交互后开始播放；若浏览器仍拒绝自动播放，会在下一次交互时静默重试，不报错。
4. **`ending` 节点 `text`**：引擎把结局节点自身的 `text` 作为收尾引句显示在结局描述下方（`.ending-layer__quote`），`endings[endingId].desc` 作为主描述。
5. **部署**：按规格由 Lead / 发布负责人执行 Cloudflare Pages 部署并写入 `docs/PUBLISHING.md`，本任务未执行部署。
