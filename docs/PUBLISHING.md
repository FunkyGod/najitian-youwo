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

---

## 游戏发布助理 · 全平台发布记录（2026-12-27）

> 说明：主版本 `dist/` 已重新构建并通过全部本地与线上验收；各平台适配副本、素材与 ZIP 均放在 `publish/`（已加入 `.gitignore`，本机保留，不入 Git）。微信小游戏按用户要求不纳入本次发布。

### 平台状态总览

| 平台 | 状态 | 链接 / 编号 | 适配包 / 素材 | 备注 |
|---|---|---|---|---|
| TapTap Play（社区版） | ✅ 已上线 | https://play.taptap.com/p/eb3mu7-najitian-youwo （game id `u-hhg23ndb5x`，code `eb3mu7`，快照 `4ae6564e9e5d0b328b4f`） | `publish/taptap-play/`（57 文件；本地重建 6,127,210 B，实际上传 6,127,155 B，约 5.84 MiB）；封面 `publish/taptap-play-cover.webp`（600×800） | `check_game` passed：初始传输估算 77,259 B（<1.5MiB 限值），包体 5.84 MiB（<64MiB）；2 条 warn：`config.no_demo`、`code.local_storage`（宿主桥已提供 localStorage shim）；图片转 WebP（25 张，4.25 MiB）、音频压缩 MP3（12 个，1.46 MiB）；注入 `tap-host-bridge.js` 与安全区 CSS；无头 390×844 / 320×568 全流程通过（标题→开始→章节卡→推进→选择→结局→返回标题，console error 0 / 失败请求 0）；已公开 live |
| TapTap 开发者平台 | ✅ 已上线 | app_id `1217976`，版本 `V-20261227`（version_id / audit_id `1602315`）；商店页 https://www.taptap.cn/app/1217976 （HTTP 200）；资料页 https://developer.taptap.cn/v3/588792/app/1217976/store/update | H5 包 `publish/taptap-platform/najitian-youwo-h5.zip`（5,972,557 B，40 条目，根目录 `najitian-youwo/`；h5PackageId `390266`，h5VersionId `1003662`，artifactId `443255`）；素材目录 `publish/taptap-platform/materials/` | 新建 app（类别 `word` 文字剧情/互动小说，H5，适龄 8）。素材：图标 `icon-512.png`（512×512，asset `1801194`）；横版宣传图 `banner-1920x1080.jpg`（1920×1080，asset `1801305`，v2 按要求移除标题外多余文字后预检 passed）；方图 `square-1440x1440.jpg`（1440×1440，asset `1801197`）；实机截图 6 张 780×1688（`shots/shot-01..06.png`，asset `1801198/1801201/1801204/1801207/1801212/1801214`）；实机录屏 `gameplay-demo.mp4`（780×1688，22.29 s，H.264，videoId `6362748`，全程真实游戏画面）。资料：简介、开发者的话（无引导评论表述）、开发商 FunkyGod、`promotion_material_type=BANNER_4`、推荐语「在她最需要的那几天，学着照顾她」、`region_flag_android=4` / `region_flag_ios=0`（正式上线）、小游戏广告关闭。资质：AI 接入声明（不提供 AIGC 服务，包体 h5，audit `542885`）、适龄分级 8（audit `542885`）、独立隐私声明「不处理个人信息」（audit `48556`，隐私扫描 report_key `b203be6f…522b`，包体版本 1003662）均已审核通过；`precheck-review` 机审先驳回横版宣传图多余文字，按原因重做 v2 后 `preaudit_status=passed`、`blockers=[]` 并提审成功；已审核通过自动上线。宣传图与图标为 Art 原创水彩主视觉（raw 原图保留在 `materials/raw/`，`tools/make-taptap-materials.py` 统一标题版式） |
| 小红书小工具 | ✅ 已发布 | appId `6b307e1a27bb4e001598ec18`，v1.0.0，`status=2`「已发布」，`rejectReason` 为空；预览 appId `6b307e03fae1a5001592bcc7`；二维码 `publish/xiaohongshu-publish/preview-qr.png` | ZIP `publish/najitian-youwo-xhs-1.0.0.zip`（5,971,166 B，40 文件，根目录 `index.html`）；适配目录 `publish/xiaohongshu/`；图标 `publish/xiaohongshu-publish/icon.png`（512×512）；封面 `publish/xiaohongshu-publish/cover.jpg`（900×1200） | 适配：Vite IIFE 经典脚本（无 `type=module`、无内联脚本、无 import/export）、无 fetch/XHR/外网请求、移除 manifest/favicon 外链、WebP 压缩图片（q72，25 张 4.25 MiB）+ 压缩 MP3（1.46 MiB）；`audit_artifact.py` 对目录与 ZIP 均 PASS（仅 1 条建议性 warn：zip 5.69 MiB > 建议 2 MiB，硬限 10 MiB）；无头 390×844 / 320×568 全流程通过、console error 0；预览二维码已回传主对话；用户已明确继续发布，已执行 `redapp submit --confirm` 送审成功（appId `6b307e1a27bb4e001598ec18`） |
| 抖音小站 | ✅ 已投稿 · 审核中 | task_id `7723752436023823144`，app_id `tt6f7819c5f050ba0821`，版本 `0.0.1`；作品直达页 https://creator.douyin.com/doubridge/?task_id=7723752436023823144 | 工程目录 `publish/douyin/`（48 文件，6.08 MiB）；交付 ZIP `publish/douyin-interact.zip`（6,000,131 B，sha256 `682fb82719e3c0183d7970025fee178d98caa930f78e69db11ec826363426740`）；封面 `publish/douyin-cover.jpg`（900×1200） | 已按平台要求从 DOM/CSS 迁移为 Canvas 2D（Feed / Detail 真双场景文件）：复用纯逻辑引擎（5 章 82 节点 4 结局、数值/分支/结局判定完整保留），Canvas 绘制标题页、章节卡、打字机对白、立绘、选项、HUD/菜单/数值面板、结局页、图鉴、Toast；`scenes/feed.js` 自绘入口按钮「陪她度过那几天」单击 `dy.enterDetail()`，`scenes/detail.js` 完整流程；`dy.deferFeedReady()`、`dy.onLifecycleChange()`、`dy.watchSafeArea()` + `safe-layout` 安全区避让、按需重绘 + 对话指示三角约 7fps 呼吸；图片全部 JPG/PNG（3.69 MiB，无 webp）、音频 MP3（1.46 MiB，无 ogg）、中文字体子集 2×~422KB（`fontTools.subset`）；`check` 0 error、2 warning（`h5.local-storage`、适配层 `document.createElement().relList`）；最终 ZIP 无头自检双 DPR `startup/round_trip/actions` 全部 passed（DPR1/DPR2，Feed 点按进详情→开始→章节卡→推进→选择→选择后剧情），`--scene detail` 详情冷启动 passed，首屏样式校验 stage 3 通过；已查看 Feed 首帧/详情/对话/选项/返回截图，构图一致无黑屏；门户确认《抖音小站服务协议》后点击「发布到抖音」，`status` 回读 `publish_status=2`「已投稿」，`published_at=2026-12-27T03:17:14.470Z`（北京时间 2026-12-27 11:17:14） |
| B站 Toy | 🚧 受阻（平台准入） | 账号「猫咪不吃愚」此前已确认不在 Toy CLI 白名单（`TOY_AUTH_DENIED`），本次未重复登录/授权；`toy_status` 回读 `logged_in=false` | 预检包 `publish/bilibili-toy/`（40 文件，6,062,855 B，入口 `index.html` 4,834 B）；封面 `publish/bilibili-toy-cover.jpg`（1200×900，278,601 B） | 本地已完成：`dist` + WebP 图片 + 压缩 MP3，无宿主桥/清单；无头 390×844 / 320×568 全流程通过；`toy_preflight` 返回 `ok:true`、`errors:[]`、`warnings:[]`；待官方 Toy 资格/白名单通过后执行 `toy_login` → `toy_preview` → `toy_submit` |
| Cloudflare Pages（H5 基线） | ✅ 已上线 | https://najitian.funkygod.vip （项目 `najitian-youwo`，CNAME → `najitian-youwo.pages.dev`） | — | 保持原记录；本次提交触发 Pages 自动重建，线上 HTTP 200、标题《那几天，有我》，`scripts/live-check.mjs` 通过（console error 0 / 失败请求 0） |
| GitHub | ✅ 已开源 | https://github.com/FunkyGod/najitian-youwo （MIT） | 仓库源码 + `docs/` + `tools/` | 已包含本次发布适配脚本与发布记录；`publish/` 与 `dist/` 不入 Git |

### 本次新增适配脚本与改动

- `src/ui/stage.ts`：`assetUrl` 支持构建期 `__IMG_EXT__='webp'` 或运行期 `window.__IMG_EXT__='webp'` 切换图片扩展名；默认构建仍使用原 JPG/PNG，不影响线上主版本。
- `tools/compress-audio.py`：`dist/assets/audio` → `dist/audio-compact`（BGM 56kbps / SFX 40–48kbps MP3，1.46 MiB）。
- `tools/compress-images.py`：`public/assets` → WebP（q72，4.25 MiB）；`tools/compress-images-douyin.py`：JPG/PNG 压缩（无 WebP，3.69 MiB）。
- `tools/taptap-host-bridge.js` + `tools/build-taptap-play.mjs`：TapTap Play 包（WebP + 压缩音频 + 宿主桥 + 安全区 CSS + `game.json` + 14 语言 `locales/` + 600×800 封面）。
- `tools/make-taptap-materials.py`：基于 Art 原创水彩主视觉生成 1920×1080 横版宣传图、1440×1440 方图、512×512 图标；`v2` 横版移除多余宣传语与说明文字（仅保留游戏标题与英文副标题）。
- `tools/record-gameplay.mjs`：CDP 录制真实游戏流程（780×1688，约 22s），ffmpeg 编码 H.264 MP4。
- `tools/build-xiaohongshu.mjs` + `vite.xhs.config.ts`：小红书离线 IIFE 经典脚本构建与 zip 打包。
- `src/douyin/`（`main.js`、`scenes/feed.js`、`scenes/detail.js`、`game/{assets,audio,render}.js`、`safe-layout.js`、`pointer-coordinates.js`、`vendor/douyin/`）、`tools/build-douyin.mjs`、`vite.douyin.config.ts`、`tools/make-douyin-fonts.py`：抖音小站 Canvas 2D 完整迁移。
- `tools/verify-adapter.mjs`：适配包无头 390×844 / 320×568 手机竖屏全流程验收脚本（标题→开始→章节卡→推进→选择→结局→返回标题，检查图片/音频加载与失败请求）。

### 基线与各平台验收

- 主版本：`npm test` 49/49 通过；`npm run check:story` 通过（82 节点、4 结局可达）；`npm run build` 通过；`npm run test:e2e` 22 项通过、console error 0；`node scripts/live-check.mjs` 线上 HTTP 200 / console error 0 / 失败请求 0。
- 适配包无头验收：`publish/taptap-play`、`publish/xiaohongshu`、`publish/bilibili-toy` 均通过 390×844 与 320×568 全流程（0 console error / 0 失败请求）。
- 抖音小站：最终 ZIP `check` 0 error；无头自检 DPR1/DPR2 操作与往返全部 passed（`publish/douyin-evidence-zip/selftest-report.json`），独立详情冷启动 passed（`publish/douyin-evidence-detail/selftest-report.json`）；视觉取证截图在 `publish/douyin-evidence-zip/` 与 `publish/douyin-evidence-detail/`。

### 阻塞与需要用户操作

1. **小红书小工具**：已发布（`6b307e1a27bb4e001598ec18`，v1.0.0，status=2「已发布」）；预览二维码在 `publish/xiaohongshu-publish/preview-qr.png`。
2. **抖音小站**：已投稿（`publish_status=2`「已投稿」，2026-12-27 11:17），等待平台审核与上 Feed；审核结果与最终展示以创作者中心「内容管理」为准，不以 `published=true` 推断审核通过。
3. **B站 Toy**：需等待账号「猫咪不吃愚」的 Toy CLI 白名单/资格审核通过；包与封面已备好并通过预检，本次未重复授权/登录/上传。
4. **TapTap Play / TapTap 开发者平台 / Cloudflare Pages / GitHub**：均已上线/可访问，无需用户操作。
5. 内容主题为经期关怀/情侣日常温暖向剧情，简介、推荐语与开发者的话均按健康、得体表述填写；无登录、无内购、无联网依赖、无第三方 SDK；抖音与 TapTap 的 AI 声明均如实填写（游戏内不提供 AIGC 服务）。

### 2026-12-27 15:00（北京时间）回查

- 小红书小工具：appId `6b307e1a27bb4e001598ec18` 仍 v1.0.0 status=1「审核中」，rejectReason 为空。
- 抖音小站：task `7723752436023823144` 仍处理成功/已投稿（v0.0.1），无新增驳回或异常。
- TapTap Play、TapTap 开发者平台（1217976）、Cloudflare Pages（najitian.funkygod.vip）、GitHub 均正常（HTTP 200）。
- B站 Toy：`toy_status` 仍 `logged_in=false`，待官方白名单资格。

### 2026-12-27 18:00（北京时间）回查：小红书小工具已发布

- 小红书小工具：redapp 实时查询 appId `6b307e1a27bb4e001598ec18` v1.0.0，`status=2`「已发布」，`rejectReason` 为空。
- 抖音小站：task `7723752436023823144` 仍处理成功/已投稿（v0.0.1）。
- TapTap Play、TapTap 开发者平台（1217976）、Cloudflare Pages（najitian.funkygod.vip）均 HTTP 200；B站 Toy：`toy_status` 仍 `logged_in=false`。
- 至此《那几天，有我》主要平台均已上线/发布；仅抖音小站待审核结果、B站 Toy 等官方白名单资格。

### 2026-12-27 21:00（北京时间）回查

- 各平台无变化：小红书已发布，抖音已投稿，TapTap 双端/Cloudflare/GitHub 均正常；B站 Toy 不发布。

### 2026-12-28 00:00（北京时间）回查

- 各平台无变化：小红书已发布，抖音已投稿，TapTap 双端/Cloudflare/GitHub 均正常；B站 Toy 不发布。

### 2026-12-28 18:00（北京时间）回查

- 《那几天，有我》各平台无变化：小红书已发布，抖音已投稿，TapTap 双端/Cloudflare/GitHub 均正常；B站 Toy 不发布。

### 2026-12-29 TapTap 开发者平台：可选激励视频广告接入（V-20261229 审核中）

- **当前状态**：app `1217976` 新草稿版本 `V-20261229`（数字 `version_id` / `audit_id` `1639274`，基于线上 `V-20261227` 创建）已提交审核，读回 `status=reviewing`（审核中），发布方式 `immediate`（过审后自动上线）。线上仍为 `V-20261227`（`1602315`），**尚未上线广告版本，不代表已有广告收益**。
- **小游戏广告开关**：`miniapp_ad_enabled` 草稿原值 `false` → `true`（`save-changes` dry-run 后 `--yes`，`updated_fields: ["miniapp_ad_enabled"]`，`stale: []`），包体模块 `revision=1639274` 回读 `current_value="true"`、`filled=true`；提审后再次回读仍为 `true`。
- **广告配置**：`game-service ad-config get` 与 `development integrate ads --check` 均为 `status=active`、`selected_space_id=1065042`（竖屏），广告位 `1065042`（竖屏）/ `1065044`（横屏）；app 状态 `online`、`package_type=h5`、`miniapp_id=tapmcwomepn4vpp1cl`。
- **H5 新包**：`publish/taptap-platform/najitian-youwo-h5.zip`，大小 `5,974,104 B`，sha256 `b9a73b7f587c878d4ade1efc2bb19727e92e53a58d3e1352278f38d8643c1fbd`，40 条目，根目录唯一 `najitian-youwo/`，`archive_preflight` 无 violations/warnings；上传回执 `h5VersionId=1055706`、`h5PackageId=418690`、`artifactId=474057`、`screenOrientation=1`。新草稿主包槽位已绑定 `1055706`（原槽位 `1003662`；旧版包目录/ZIP 备份在 `publish/taptap-platform/najitian-youwo-V-20261227.bak/` 与 `najitian-youwo-h5-V-20261227.zip`）。
- **真实广告 SDK 代码进包**：仅 TapTap 开发者平台 H5 包启用了 `src/ui/taptapAd.ts` / `src/ui/extraFeatureTapTap.ts`；包内 JS 实际包含 `tap.createRewardedVideoAd`、广告位 `1065042`、`orientation: 'portrait'`、`onClose` 判定 `isEnded === true` 才发奖，以及 `onLoad/onClose/onError` 错误码归一化（`Number(errCode ?? errno)`，Android/PC 与 iOS 字符串错误码兼容）。入口为标题页玩家主动点击的「看视频 · 领今日暖心贴士（可选）」每日小福利（每日一次暖心贴士，仅本地 localStorage 记录，不修改关卡数值/结局/存档）。不自动弹广告、不阻断主线，提前关闭/加载失败/无 SDK 均只提示并保持可正常游玩。
- **其它平台保持原样**：默认 `vite.config.ts` 将 `__TAPTAP_ADS__` 固定为 `false`，默认构建与 TapTap Play 包（`publish/taptap-play`）不包含 `createRewardedVideoAd`、`1065042` 或任何广告文案/入口；`dist` 默认构建 grep 检查 0 命中。
- **本地验证**（390×844 无头 Chrome，脚本 `tools/verify-taptap-ads.mjs`，结果 `publish/taptap-platform/ads-local-verify.json`）：①无 SDK：toast「当前暂无可播放的激励视频，不影响正常游玩」、主流程可进入章节/对话、0 console error；②模拟完整观看 `isEnded:true`：传入 `{adUnitId:"1065042",orientation:"portrait"}`，展示贴士并写入每日已领取，刷新后按钮变为「今日暖心贴士已领取」；③模拟提前关闭 `isEnded:false`：提示未完整观看、未发奖、未写 localStorage；④模拟 `load()` 拒绝（errno 1004）：平滑降级提示、未发奖、0 console error。
- **预检与提审回执**：`prepare-review-snapshot` `status=ready`、`changes=[]`、`warnings=[]`；`precheck-review`（`release_schedule={"kind":"immediate"}`）`ok=true`、`preaudit_status=passed`、`blockers=[]`、`warnings=[]`；`submit-review --yes` 成功，`version_id=1639274`、`audit_id=1639274`、`status=reviewing`；`get-version` 读回 `V-20261229` `status=reviewing`、`version_id=1639274`，日志含 `draft_created` + `review_submitted`。回执均在 `publish/taptap-platform/receipts/ad-*.json`。
- **发布说明**：本次版本新增「标题页可选激励视频每日暖心贴士」（仅 TapTap 平台版；观看完整激励视频领取当日小贴士，免费游玩不受影响，不强制、不阻断）；游戏简介/开发者的话/素材/资质等既有冻结资料未改动（草稿继承 `V-20261227`，`prepare-review-snapshot changes=[]`）；H5 平台无独立版本更新说明字段，发布说明记录于本文件。
- **基线保护**：`npm test` 49/49 通过；`npm run check:story` 通过（82 节点/4 结局，0 错误 2 条原警告）；`npm run build` 默认构建通过且不含广告代码；`npm run test:e2e` 全部通过（0 console error）。TapTap Play、小红书、抖音、B站 Toy 产物未改动。
- **后续**：等待 TapTap 审核结果；过审自动上线后需再核对线上包版本与广告实际展示/收益数据（以平台审核与数据后台为准，当前未上线不称有收益）。


### 2026-12-30 07:35（北京时间）回查

- 《那几天，有我》TapTap 开发者平台 V-20261229（audit 1639274，含激励视频广告）已上线；小红书已发布；抖音仍已投稿；站点正常。
