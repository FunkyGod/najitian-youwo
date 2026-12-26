# 《那几天，有我》— 剧情规格书（Story Spec v1.0）

> 竖屏图文剧情 + 选择分支 H5 游戏。本文档是编剧、程序、美术、音乐的**唯一契约**，所有命名以此为准。

## 1. 一句话定位

男生**林小满**第一次在女朋友**苏晴**经期那几天照顾她。温暖、日常、真诚、不油腻，吉卜力式手绘动画风。玩家以第一人称做出一个个小选择，决定这段关系的温度，走向 4 个结局。

## 2. 角色

| 角色 | 设定 | 称呼 |
|---|---|---|
| 林小满（男主 / 玩家） | 22 岁，大学生，细心但偶尔笨拙，不太懂经期知识但愿意学 | 小满 |
| 苏晴（女主） | 21 岁，文静温柔，经期第一天会痛经，怕麻烦别人 | 晴晴 |

- 说话口吻：自然口语，短句，不狗血、不油腻、不爹味；不出现低俗玩笑和性暗示。
- 健康常识要正确：红糖姜茶温热饮用、暖宝宝**隔衣**贴小腹/后腰、热敷、多喝温水、止痛药需按说明书/咨询药师（布洛芬等）、**不喝冰饮**、严重时（剧痛/晕厥/异常出血）及时就医。这些细节是加分项。

## 3. 数值与结局

- 两个隐藏数值：`care`（关心值）、`trust`（信任值），初始均为 0。
- 选择给 `effects: { care: ±n, trust: ±n }`（n 取 -5 ~ +10）。
- 所有分支在第五章末尾汇入 `gate_final`（`ending_gate` 节点），按顺序判定：

| 顺序 | 结局 ID | 条件 | 标题 | CG |
|---|---|---|---|---|
| 1 | `end_gentle` | care ≥ 70 且 trust ≥ 60 | 满分男友·温柔守护 | cg_ending_1 |
| 2 | `end_sincere` | care ≥ 50 且 trust ≥ 40 | 笨拙但真诚 | cg_ending_2 |
| 3 | `end_learning` | care ≥ 30 | 渐入佳境 | cg_ending_3 |
| 4 | `end_chaos` | 其余 | 手忙脚乱 | cg_ending_4 |

- 每条结局正文 6–10 个节点（含 1 个 `ending` 节点），要有收尾、呼应前文的伏笔、温暖的余味。
- 数值设计保证：**4 个结局全部可达**（至少各存在一条选择路径），且好结局需要认真做功课。

## 4. 章节结构（5 章）

| 章 | 标题 | 场景（bg） | 主要事件 | 选择点 |
|---|---|---|---|---|
| 1 | 清晨的电话 | bg_bedroom_boy → bg_street_morning → bg_bedroom_girl | 晴晴发消息说肚子疼，小满决定怎么回应、带什么过去 | 2–3 |
| 2 | 厨房的姜茶 | bg_kitchen | 第一次煮红糖姜茶：查做法、火候、要不要放姜 | 2–3 |
| 3 | 便利店与暖宝宝 | bg_convenience_store | 买卫生用品、暖宝宝、止痛药（咨询药师）、冰饮 vs 热饮 | 2–3 |
| 4 | 沙发上的陪伴 | bg_living_room → bg_balcony_night | 热敷、揉肚子、陪她看电影/听雨、情绪安抚 | 2–3 |
| 5 | 傍晚的约定 | bg_living_room → bg_street_evening | 症状缓解后的约定、关于以后、进入结局判定 | 1–2 |

- 每章开头有章节标题卡（由 `meta.chapters` 提供）。
- 总节点数约 60–85（含分支与结局）。
- 单节点文本 ≤ 60 个汉字（`choice` 节点的 prompt 也 ≤ 60 字）；选项 2–3 个，选项文本 ≤ 22 字。

## 5. 美术与音频引用命名（必须使用这些 key，不得自造）

- 背景 `bg`：`bg_bedroom_boy` `bg_bedroom_girl` `bg_kitchen` `bg_convenience_store` `bg_living_room` `bg_balcony_night` `bg_street_morning` `bg_street_evening` `bg_clinic` `bg_title`
- 立绘 `portrait`：`girl_normal` `girl_pain` `girl_smile` `girl_shy` `girl_angry` `girl_touched` `boy_normal` `boy_worry` `boy_smile` `boy_panic`；`null` 表示无立绘
- 结局 CG（写在 endings 里）：`cg_ending_1` `cg_ending_2` `cg_ending_3` `cg_ending_4`
- 音效 `sfx`（可选）：`sfx_phone` `sfx_click` `sfx_page` `sfx_heart` `sfx_door` `sfx_kettle` `sfx_rain`
- 背景乐 `bgm`（可选，按场景氛围）：`bgm_daily` `bgm_warm` `bgm_tender` `bgm_rain` `bgm_ending`
- 上述 `bg` / `portrait` / `cg` 在 `story.json` 里写**逻辑 key**（不带路径和后缀），引擎负责拼路径：`assets/bg/{key}.jpg`、`assets/char/{key}.png`、`assets/cg/{key}.jpg`、`assets/audio/{key}.mp3`。

## 6. story.json 数据格式（程序按此实现，编剧按此产出）

文件：`src/story/story.json`（UTF-8，无注释）。

```json
{
  "meta": {
    "title": "那几天，有我",
    "subtitle": "Some Days, With You",
    "version": "1.0",
    "start": "ch1_01",
    "chapters": [
      { "id": 1, "title": "第一章 · 清晨的电话", "subtitle": "雨还没停，电话先响了" }
    ]
  },
  "stats": {
    "care":  { "label": "关心值", "initial": 0 },
    "trust": { "label": "信任值", "initial": 0 }
  },
  "endings": {
    "end_gentle":   { "title": "满分男友 · 温柔守护", "cg": "cg_ending_1", "desc": "……" },
    "end_sincere":  { "title": "笨拙但真诚", "cg": "cg_ending_2", "desc": "……" },
    "end_learning": { "title": "渐入佳境", "cg": "cg_ending_3", "desc": "……" },
    "end_chaos":    { "title": "手忙脚乱", "cg": "cg_ending_4", "desc": "……" }
  },
  "nodes": {
    "ch1_01": {
      "chapter": 1,
      "type": "say",
      "bg": "bg_bedroom_boy",
      "speaker": "旁白",
      "portrait": null,
      "text": "清晨的雨声把林小满吵醒，手机在床头轻轻震了一下。",
      "next": "ch1_02"
    },
    "ch1_05": {
      "chapter": 1,
      "type": "choice",
      "bg": "bg_bedroom_boy",
      "text": "手机那头安静了几秒，你要怎么回她？",
      "choices": [
        { "text": "先问清楚她现在哪里不舒服", "next": "ch1_06a", "effects": { "care": 6, "trust": 4 } },
        { "text": "直接说：我马上过来", "next": "ch1_06b", "effects": { "care": 4, "trust": 2 } },
        { "text": "先回一句「多喝热水」", "next": "ch1_06c", "effects": { "care": -4, "trust": -3 } }
      ]
    },
    "gate_final": {
      "chapter": 5,
      "type": "ending_gate",
      "rules": [
        { "if": { "careMin": 70, "trustMin": 60 }, "next": "end_gentle" },
        { "if": { "careMin": 50, "trustMin": 40 }, "next": "end_sincere" },
        { "if": { "careMin": 30 }, "next": "end_learning" }
      ],
      "default": "end_chaos"
    },
    "end_gentle": {
      "chapter": 5,
      "type": "ending",
      "endingId": "end_gentle",
      "bg": "bg_balcony_night",
      "text": "……",
      "next": null
    }
  }
}
```

### 节点类型与字段

| type | 字段 | 说明 |
|---|---|---|
| `say` | `chapter`, `bg`, `speaker`（"旁白" / "小满" / "晴晴"）, `portrait`（key 或 null）, `text`, `next`, 可选 `sfx` `bgm` `wait`(ms) | 普通台词/旁白 |
| `choice` | `chapter`, `bg`, 可选 `speaker`/`portrait`, `text`, `choices[]`, 可选 `sfx` `bgm` | `choices[i]` = `{ text, next, effects?: {care?,trust?}, flags?: string[], reply?: string }`；`reply` 是选择后可选的一句即时反馈（可为空） |
| `ending_gate` | `chapter`, `rules[]`, `default` | 按 `rules` 顺序取第一条满足的 `next`，否则 `default` |
| `ending` | `chapter`, `endingId`, `bg`（或 `cg` 用 endings 里的 cg）, `text`, `next: null` | 结局节点；引擎展示结局 CG + 标题 + 数值 + 重玩/回标题 |

规则：
- 所有 `next` / `choices[].next` / `rules[].next` / `default` 必须指向 `nodes` 中存在的 id，且不能为 null（除 `ending`）。
- 所有节点必须能从 `meta.start` 到达；所有 `ending` 必须至少有一条可达路径；不得有孤立节点。
- 每个 `say`/`choice` 节点都要写 `bg`（每个节点都可独立渲染，方便任意读档）。
- `speaker` 为 "小满" 或 "晴晴" 时建议配对应 `portrait`。
- 章节切换时引擎自动播标题卡（不需要在节点里写）。
- `sfx` / `bgm` 可省略；`bgm` 表示从该节点起切换背景乐（同曲不重启）。

## 7. 交付清单（编剧）

1. `src/story/story.json`（完整 5 章 + 4 结局）
2. `docs/story-text.md`（纯文本剧本，便于审校；可选但推荐）
3. 自检：用 Node 脚本校验（见 `docs/tech-spec.md` 的 `scripts/check-story.mjs` 或自己临时脚本）——所有 next 有效、无孤立节点、4 结局可达、文本长度达标。
