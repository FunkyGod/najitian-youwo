# 《那几天，有我》剧本全文（可读版）

> 对应数据文件：`src/story/story.json`（唯一数据源，本文件由脚本从 story.json 生成，便于审校）。
> 节点总数：82 ｜ 章节：5 章 + 4 个结局 ｜ 数值：care 关心值 / trust 信任值，初始均为 0。

---

## 结局判定（gate_final，按顺序取第一条满足的规则）

| 顺序 | 结局 ID | 条件 | 标题 | CG |
|---|---|---|---|---|
| 1 | `end_gentle` | care ≥ 70 且 trust ≥ 60 | 满分男友 · 温柔守护 | `cg_ending_1` |
| 2 | `end_sincere` | care ≥ 50 且 trust ≥ 40 | 笨拙但真诚 | `cg_ending_2` |
| 3 | `end_learning` | care ≥ 30 | 渐入佳境 | `cg_ending_3` |
| 4 | `end_chaos` | 其余 | 手忙脚乱 | `cg_ending_4` |

---

## 第一章 · 清晨的电话

*雨还没停，消息先到了*

**`ch1_01` · 旁白**　〔bg_bedroom_boy｜无立绘｜sfx `sfx_phone`，bgm `bgm_daily`〕

> 清晨的雨声里，手机在床头轻轻震了一下。林小满迷迷糊糊地摸过来，屏幕亮着。

**`ch1_02` · 晴晴**　〔bg_bedroom_boy｜无立绘〕

> 「今天肚子好疼……不想麻烦你，就是有点难受。」

**`ch1_03` · ❖ 选择点 1-1**　〔bg_bedroom_boy〕

> 屏幕亮着，你要怎么回她？

- **A.** 先问清楚她疼在哪、严不严重　→ `ch1_04a`　｜　care +7，trust +5
- **B.** 直接说：等我，我马上过来　→ `ch1_04b`　｜　care +4，trust +2
- **C.** 回一句：多喝热水，早点休息　→ `ch1_04c`　｜　care -5，trust -4

**`ch1_04a` · 小满**　〔bg_bedroom_boy｜立绘 `boy_worry`（担心皱眉）〕

> 先别急，是哪种疼？有没有发烧或者别的不舒服？

**`ch1_04b` · 小满**　〔bg_bedroom_boy｜立绘 `boy_normal`（自然）〕

> 等我，我马上过来。

**`ch1_04c` · 小满**　〔bg_bedroom_boy｜立绘 `boy_normal`（自然）〕

> 多喝热水，早点休息。

**`ch1_05` · 旁白**　〔bg_bedroom_boy｜无立绘〕

> 他换好衣服，抓起背包，走到门口又停下，回头看了一眼桌上的东西。

**`ch1_06` · ❖ 选择点 1-2**　〔bg_bedroom_boy〕

> 出门前，你决定带点什么？

- **A.** 保温杯灌满温水，再带上伞和外套　→ `ch1_07`　｜　care +7，trust +4　｜　即时反馈：「保温杯、伞、外套，一样没落下。」
- **B.** 手机钱包一拿，拔腿就走　→ `ch1_07`　｜　care +1，trust 0　｜　即时反馈：「他抓起手机和钥匙就冲出了门。」
- **C.** 先把这局游戏打完再说　→ `ch1_07`　｜　care -6，trust -5　｜　即时反馈：「一局打完，他才慌慌张张地出门。」

**`ch1_07` · 旁白**　〔bg_street_morning｜无立绘｜sfx `sfx_door`〕

> 雨刚停，路面湿亮，积水映着灰白的天。小满撑着伞，快步走过街角。

**`ch1_08` · ❖ 选择点 1-3**　〔bg_street_morning〕

> 路过早餐摊，要不要停下？

- **A.** 买一份热粥和热豆浆带上　→ `ch1_09`　｜　care +6，trust +4　｜　即时反馈：「热粥捧在手里，暖暖的。」
- **B.** 她大概没胃口，先赶路　→ `ch1_09`　｜　care +2，trust +1　｜　即时反馈：「他加快脚步，没在摊位前停留。」
- **C.** 顺手买两杯冰可乐　→ `ch1_09`　｜　care -5，trust -3　｜　即时反馈：「冰可乐在袋子里沁出凉意。」

**`ch1_09` · 旁白**　〔bg_bedroom_girl｜无立绘｜sfx `sfx_door`，bgm `bgm_warm`〕

> 门开了，晴晴裹着厚毯子站在门后，脸色有些发白，头发随意地扎着。

**`ch1_10` · 晴晴**　〔bg_bedroom_girl｜立绘 `girl_pain`（皱眉捂腹）〕

> 你怎么真的来了……外面还下着雨。

**`ch1_11` · 小满**　〔bg_bedroom_girl｜立绘 `boy_worry`（担心皱眉）〕

> 先回床上躺着，今天交给我。

*本章选择点：3 个。*

---

## 第二章 · 厨房的姜茶

*第一次为你下厨，手有点抖*

**`ch2_01` · 旁白**　〔bg_kitchen｜无立绘｜bgm `bgm_warm`〕

> 厨房里，小满系上围裙，对着一袋红糖和一块姜发呆。他平时只煮过泡面。

**`ch2_02` · ❖ 选择点 2-1**　〔bg_kitchen〕

> 第一次煮红糖姜茶，你打算怎么做？

- **A.** 先查一下做法和注意事项　→ `ch2_03a`　｜　care +7，trust +5
- **B.** 凭感觉来，红糖姜片一起下锅　→ `ch2_03b`　｜　care +3，trust +1
- **C.** 多放点糖，越甜越好喝　→ `ch2_03c`　｜　care -3，trust -2

**`ch2_03a` · 小满**　〔bg_kitchen｜立绘 `boy_normal`（自然）〕

> 姜切片，水开后小火煮十分钟，再放红糖。

**`ch2_03b` · 小满**　〔bg_kitchen｜立绘 `boy_normal`（自然）〕

> 应该……差不多就行吧？

**`ch2_03c` · 小满**　〔bg_kitchen｜立绘 `boy_smile`（温暖笑）〕

> 甜一点，她应该会喜欢。

**`ch2_04` · 旁白**　〔bg_kitchen｜无立绘｜sfx `sfx_kettle`〕

> 锅里的水咕嘟咕嘟响，姜的辛香慢慢漫开，玻璃窗上蒙了一层薄薄的白雾。

**`ch2_05` · ❖ 选择点 2-2**　〔bg_kitchen〕

> 姜茶快好了，还有什么要注意？

- **A.** 盛出来放温，趁热喝但不烫口　→ `ch2_06`　｜　care +6，trust +4　｜　即时反馈：「他试了试温度，刚好入口。」
- **B.** 加几块冰，凉得快一点　→ `ch2_06`　｜　care -5，trust -4　｜　即时反馈：「冰块落进热茶里，发出细小的声响。」
- **C.** 端过去再说，烫不烫她自己试　→ `ch2_06`　｜　care 0，trust 0　｜　即时反馈：「他端着杯子，脚步有点急。」

**`ch2_06` · 旁白**　〔bg_kitchen｜无立绘〕

> 茶色琥珀，暖意顺着杯壁慢慢往上爬。他小心地撇去浮沫，尝了一小口。

**`ch2_07` · ❖ 选择点 2-3**　〔bg_kitchen〕

> 端过去之前，还该准备点什么？

- **A.** 拿个热水袋，再用毛巾裹一层　→ `ch2_08`　｜　care +6，trust +4　｜　即时反馈：「热水袋灌好，他用毛巾仔细裹了一层。」
- **B.** 只端茶过去，别的不急　→ `ch2_08`　｜　care +1，trust +1　｜　即时反馈：「他端着茶，快步往门口走。」
- **C.** 顺手把电视声音开大　→ `ch2_08`　｜　care -3，trust -3　｜　即时反馈：「客厅的电视声一下子盖过了雨声。」

**`ch2_08` · 旁白**　〔bg_kitchen｜无立绘〕

> 晴晴裹着毯子走到厨房门口，扶着门框探进头来，鼻尖被暖气熏得微红。

**`ch2_09` · 晴晴**　〔bg_kitchen｜立绘 `girl_normal`（平静微笑）〕

> 好香啊……你什么时候学会的？

*本章选择点：3 个。*

---

## 第三章 · 便利店与暖宝宝

*货架前，认真做一次功课*

**`ch3_01` · 旁白**　〔bg_convenience_store｜无立绘｜bgm `bgm_daily`〕

> 便利店暖白的灯光下，小满推着购物篮站在货架前，清单在手机里列了一长串。

**`ch3_02` · 旁白**　〔bg_convenience_store｜无立绘〕

> 手机里，晴晴说卫生巾快用完了，还发来了常用的牌子和长度。

**`ch3_03` · 旁白**　〔bg_convenience_store｜无立绘〕

> 他照着牌子找到货架，拿得干脆利落，没有一丝犹豫。

**`ch3_04` · 旁白**　〔bg_convenience_store｜无立绘〕

> 接下来是暖宝宝。他拿起一包，翻到背面，一行行看起说明。

**`ch3_05` · ❖ 选择点 3-1**　〔bg_convenience_store〕

> 暖宝宝怎么用，你心里有数吗？

- **A.** 隔着衣服贴在小腹或后腰　→ `ch3_06`　｜　care +7，trust +5　｜　即时反馈：「他把「请勿直接接触皮肤」看了两遍。」
- **B.** 直接贴在皮肤上，越热越舒服　→ `ch3_06`　｜　care -4，trust -3　｜　即时反馈：「背面那行小字，他没留意。」
- **C.** 拿不准，那就先不买了　→ `ch3_06`　｜　care +1，trust 0　｜　即时反馈：「他把暖宝宝放回了货架。」

**`ch3_06` · 旁白**　〔bg_convenience_store｜无立绘〕

> 走到药品区，货架上摆着好几种止痛药，旁边站着穿白大褂的药师。

**`ch3_07` · ❖ 选择点 3-2**　〔bg_convenience_store〕

> 止痛药要不要买？

- **A.** 去问药师，按说明选合适的药　→ `ch3_08`　｜　care +7，trust +6　｜　即时反馈：「药师讲清用法用量，他认真听完才点头。」
- **B.** 拿最贵的一盒，贵肯定好　→ `ch3_08`　｜　care +2，trust 0　｜　即时反馈：「他抱着最贵的那盒，心里还是没底。」
- **C.** 是药三分毒，忍忍就过去了　→ `ch3_08`　｜　care -4，trust -3　｜　即时反馈：「他把药放回去，觉得忍一忍就好。」

**`ch3_08` · 旁白**　〔bg_convenience_store｜无立绘〕

> 结账前，他走到饮料柜前，冷气扑面而来。

**`ch3_09` · ❖ 选择点 3-3**　〔bg_convenience_store〕

> 饮料柜里，你拿什么？

- **A.** 拿一瓶温水或热饮　→ `ch3_10`　｜　care +6，trust +4　｜　即时反馈：「温热的瓶子握在手里，很踏实。」
- **B.** 拿她平时爱喝的冰奶茶　→ `ch3_10`　｜　care -5，trust -3　｜　即时反馈：「杯壁上的水珠，凉得让人皱眉。」
- **C.** 不拿了，家里有白开水　→ `ch3_10`　｜　care 0，trust 0　｜　即时反馈：「他想起家里的水壶，就没再拿。」

**`ch3_10` · 旁白**　〔bg_convenience_store｜无立绘｜sfx `sfx_door`〕

> 提着袋子走出便利店，风里带着雨后的潮气，他把袋子往怀里拢了拢。

*本章选择点：3 个。*

---

## 第四章 · 沙发上的陪伴

*雨声很长，陪你把时间熬慢*

**`ch4_01` · 旁白**　〔bg_living_room｜无立绘｜bgm `bgm_warm`〕

> 回到客厅，晴晴蜷在沙发上，怀里抱着暖水袋，电视开着却没人在看。

**`ch4_02` · 晴晴**　〔bg_living_room｜立绘 `girl_pain`（皱眉捂腹）〕

> 坐着比躺着舒服一点……就是还是坠坠地疼。

**`ch4_03` · ❖ 选择点 4-1**　〔bg_living_room〕

> 你想帮她缓解一下，怎么做？

- **A.** 把热毛巾隔衣敷在她小腹上　→ `ch4_04a`　｜　care +7，trust +5
- **B.** 用手使劲揉，越用力越管用　→ `ch4_04b`　｜　care +1，trust 0
- **C.** 让她自己躺着，我去打游戏　→ `ch4_04c`　｜　care -6，trust -5

**`ch4_04a` · 小满**　〔bg_living_room｜立绘 `boy_smile`（温暖笑）〕

> 温度刚好，敷一会儿应该会舒服些。

**`ch4_04b` · 晴晴**　〔bg_living_room｜立绘 `girl_pain`（皱眉捂腹）〕

> 轻、轻一点……这样有点疼。

**`ch4_04c` · 旁白**　〔bg_living_room｜无立绘〕

> 他戴上耳机，客厅里安静得只剩雨声。

**`ch4_05` · 旁白**　〔bg_living_room｜无立绘｜sfx `sfx_rain`，bgm `bgm_rain`〕

> 窗外的雨又下了起来，细细地敲在玻璃上，客厅里安静得能听见呼吸。

**`ch4_06` · ❖ 选择点 4-2**　〔bg_living_room〕

> 下午的时间，你想怎么陪她？

- **A.** 问她想看电影还是听雨，陪她一起　→ `ch4_07`　｜　care +6，trust +5　｜　即时反馈：「她选了老电影，声音调得很轻。」
- **B.** 电视放她爱看的，自己刷手机　→ `ch4_07`　｜　care +2，trust 0　｜　即时反馈：「她看了一会儿，视线却落在窗外。」
- **C.** 念叨一句「你怎么这么娇气」　→ `ch4_07`　｜　care -5，trust -5　｜　即时反馈：「她没说话，把毯子往上拉了拉。」

**`ch4_07` · 旁白**　〔bg_living_room｜无立绘｜bgm `bgm_warm`〕

> 天色暗下来，雨声渐渐小了。她忽然轻声说，想出去透透气。

**`ch4_08` · 旁白**　〔bg_balcony_night｜无立绘｜bgm `bgm_tender`〕

> 阳台的风很轻，带着雨后的凉意。远处万家灯火一盏盏亮了起来。

**`ch4_09` · 晴晴**　〔bg_balcony_night｜立绘 `girl_shy`（害羞）〕

> 其实……每次那几天，我都不太想麻烦别人。

**`ch4_10` · ❖ 选择点 4-3**　〔bg_balcony_night〕

> 她低着头，声音很轻。你要怎么回？

- **A.** 认真听完，说「以后可以麻烦我」　→ `ch4_11`　｜　care +6，trust +7　｜　即时反馈：「她抬起头，眼睛在灯火里亮了一下。」
- **B.** 说「这有什么好麻烦的」，岔开话题　→ `ch4_11`　｜　care +2，trust +1　｜　即时反馈：「她笑了笑，没再往下说。」
- **C.** 说「下次记得提前告诉我」　→ `ch4_11`　｜　care 0，trust -2　｜　即时反馈：「她轻轻「嗯」了一声。」

**`ch4_11` · 小满**　〔bg_balcony_night｜立绘 `boy_smile`（温暖笑）｜sfx `sfx_heart`〕

> 以后那几天，我都想在。

*本章选择点：3 个。*

---

## 第五章 · 傍晚的约定

*那几天，有我*

**`ch5_01` · 旁白**　〔bg_living_room｜无立绘｜bgm `bgm_warm`〕

> 晚上，晴晴的气色好了许多，还主动说饿了，裹着毯子靠在沙发上。

**`ch5_02` · ❖ 选择点 5-1**　〔bg_living_room〕

> 她问晚上吃什么，你提议？

- **A.** 煮一锅清淡的热汤面，少油少辣　→ `ch5_03`　｜　care +6，trust +4　｜　即时反馈：「热汤下肚，她的脸色又暖了几分。」
- **B.** 点麻辣火锅，好好犒劳一下　→ `ch5_03`　｜　care -4，trust -2　｜　即时反馈：「她看着红油，犹豫着没动筷子。」
- **C.** 随便吃点零食对付一下　→ `ch5_03`　｜　care 0，trust -1　｜　即时反馈：「她拆开一包薯片，又放下了。」

**`ch5_03` · 晴晴**　〔bg_living_room｜立绘 `girl_shy`（害羞）〕

> 今天……谢谢你。下次那几天，你还会来吗？

**`ch5_04` · ❖ 选择点 5-2**　〔bg_living_room〕

> 你看着她，认真地回答？

- **A.** 会，而且下次我想做得更好　→ `ch5_05a`　｜　care +8，trust +6
- **B.** 会啊，下次可能还是会手忙脚乱　→ `ch5_05b`　｜　care +5，trust +4
- **C.** 到时候看情况吧　→ `ch5_05c`　｜　care -4，trust -4

**`ch5_05a` · 小满**　〔bg_living_room｜立绘 `boy_smile`（温暖笑）〕

> 我记了笔记，下次一定比今天更好。

**`ch5_05b` · 小满**　〔bg_living_room｜立绘 `boy_smile`（温暖笑）〕

> 手忙脚乱也没关系，反正我会在。

**`ch5_05c` · 小满**　〔bg_living_room｜立绘 `boy_normal`（自然）〕

> 到时候……看情况吧。

**`ch5_06` · 旁白**　〔bg_street_evening｜无立绘｜bgm `bgm_ending`〕

> 傍晚的街道亮起暖黄路灯，晚霞还没褪尽，两人并肩慢慢走着。

**`ch5_07` · 晴晴**　〔bg_street_evening｜立绘 `girl_smile`（开心笑）〕

> 今天，其实一点都不难熬。

**`ch5_08` · 小满**　〔bg_street_evening｜立绘 `boy_smile`（温暖笑）〕

> 那几天，有我。

*本章选择点：2 个。*

---

## 第五章末 · 结局判定节点 `gate_final`

```json
{
  "chapter": 5,
  "type": "ending_gate",
  "rules": [
    {
      "if": {
        "careMin": 70,
        "trustMin": 60
      },
      "next": "end_gentle_01"
    },
    {
      "if": {
        "careMin": 50,
        "trustMin": 40
      },
      "next": "end_sincere_01"
    },
    {
      "if": {
        "careMin": 30
      },
      "next": "end_learning_01"
    }
  ],
  "default": "end_chaos_01"
}
```

---

## 结局 · 满分男友 · 温柔守护（`end_gentle`）

**CG：`cg_ending_1`**　｜　从清晨那条消息到傍晚的晚霞，你把每一件小事都放在了心上。她靠在你肩头，知道那几天再也不用一个人熬。

**`end_gentle_01` · 旁白**　〔bg_balcony_night｜无立绘｜bgm `bgm_tender`〕

> 晚霞把天边染成温柔的橘色，风里还有雨后的清甜。阳台上的灯亮了。

**`end_gentle_02` · 晴晴**　〔bg_balcony_night｜立绘 `girl_touched`（眼眶微湿）〕

> 以前那几天，我都是自己熬过去的。

**`end_gentle_03` · 小满**　〔bg_balcony_night｜立绘 `boy_smile`（温暖笑）〕

> 以后不用一个人熬了。

**`end_gentle_04` · 旁白**　〔bg_balcony_night｜无立绘〕

> 她轻轻靠在他肩上，发梢蹭着他的手臂，像是把整个傍晚都交给了这一刻。

**`end_gentle_05` · 旁白**　〔bg_balcony_night｜无立绘〕

> 他想起清晨那条消息，幸好自己没有只回一句多喝热水，而是真的走了过来。

**`end_gentle` · 结局节点（ending）**　〔bg bg_balcony_night｜endingId `end_gentle`｜CG 见 endings[`end_gentle`].cg〕

> 「那几天，有我。」他轻声说。她笑着点了点头，把他的手握得更紧了些。

*本结局共 6 个节点（含 1 个 ending 节点）。*

---

## 结局 · 笨拙但真诚（`end_sincere`）

**CG：`cg_ending_2`**　｜　姜切得歪歪扭扭，糖也放多了，可她笑着说比昨天好喝。不完美的照顾，也是认真爱人的样子。

**`end_sincere_01` · 旁白**　〔bg_kitchen｜无立绘｜bgm `bgm_warm`〕

> 第二天一早，小满又钻进厨房，说想再试一次姜茶，这次还摊开了笔记本。

**`end_sincere_02` · 旁白**　〔bg_kitchen｜无立绘〕

> 这一次，姜切得歪歪扭扭，糖也放多了，锅边还溅出一小圈焦糖色。

**`end_sincere_03` · 晴晴**　〔bg_kitchen｜立绘 `girl_smile`（开心笑）〕

> 有点甜，不过……比昨天好喝。

**`end_sincere_04` · 小满**　〔bg_kitchen｜立绘 `boy_panic`（手忙脚乱）〕

> 真的吗？我还怕又搞砸了。

**`end_sincere_05` · 旁白**　〔bg_kitchen｜无立绘〕

> 她捧着杯子笑出了声，厨房里都是姜和糖的味道，窗外阳光正好。

**`end_sincere` · 结局节点（ending）**　〔bg bg_kitchen｜endingId `end_sincere`｜CG 见 endings[`end_sincere`].cg〕

> 不完美，但他把一整天都认真地放在了这里。

*本结局共 6 个节点（含 1 个 ending 节点）。*

---

## 结局 · 渐入佳境（`end_learning`）

**CG：`cg_ending_3`**　｜　这一天的照顾还有些生涩，但你开始把「经期照顾小贴士」一条条记进备忘录。下一次，会更好。

**`end_learning_01` · 旁白**　〔bg_living_room｜无立绘｜bgm `bgm_warm`〕

> 送走晴晴后，小满坐在沙发上，翻开手机，回想着今天手忙脚乱的每一幕。

**`end_learning_02` · 旁白**　〔bg_living_room｜无立绘｜sfx `sfx_click`〕

> 搜索框里，他一个字一个字敲下「经期照顾小贴士」，认真地往下翻。

**`end_learning_03` · 小满**　〔bg_living_room｜立绘 `boy_normal`（自然）〕

> 原来暖宝宝要隔衣贴，原来热敷也有讲究，原来止痛药要先问清楚。

**`end_learning_04` · 旁白**　〔bg_living_room｜无立绘｜sfx `sfx_page`〕

> 他把要点一条条记进备忘录，像在准备一场重要的考试，还画了重点。

**`end_learning_05` · 旁白**　〔bg_living_room｜无立绘〕

> 手机亮了，是晴晴发来的消息：「今天谢谢你，明天见。」

**`end_learning` · 结局节点（ending）**　〔bg bg_living_room｜endingId `end_learning`｜CG 见 endings[`end_learning`].cg〕

> 他回了一句：「下次，我会做得更好。」

*本结局共 6 个节点（含 1 个 ending 节点）。*

---

## 结局 · 手忙脚乱（`end_chaos`）

**CG：`cg_ending_4`**　｜　姜茶煮糊了，暖宝宝贴反了，你抱着毯子在客厅打转。她被你逗笑——至少今天，你没有缺席。

**`end_chaos_01` · 旁白**　〔bg_living_room｜无立绘｜bgm `bgm_daily`〕

> 一整天，小满都在客厅和房间之间来回打转，脚上还穿着一只拖鞋。

**`end_chaos_02` · 旁白**　〔bg_living_room｜无立绘〕

> 姜茶煮糊了，暖宝宝贴反了，伞也忘在了她家，连手机都差点弄丢。

**`end_chaos_03` · 小满**　〔bg_living_room｜立绘 `boy_panic`（手忙脚乱）〕

> 对不起对不起，我是不是越帮越忙？

**`end_chaos_04` · 晴晴**　〔bg_living_room｜立绘 `girl_angry`（鼓嘴假装生气）〕

> 你呀……下次能不能先问问再动手？

**`end_chaos_05` · 旁白**　〔bg_living_room｜无立绘〕

> 她嘴上抱怨着，却忍不住笑出了声，把怀里的毯子分了一半给他。

**`end_chaos` · 结局节点（ending）**　〔bg bg_living_room｜endingId `end_chaos`｜CG 见 endings[`end_chaos`].cg〕

> 也许笨手笨脚，但至少，他今天没有缺席。

*本结局共 6 个节点（含 1 个 ending 节点）。*

---

## 附录 · 四条示例路径与最终数值

以下路径均从 `ch1_01` 开始，依次经过 14 个选择点后进入 `gate_final`。

### 满分男友 · 温柔守护（`end_gentle`）—— 全部选最佳照顾选项

- `ch1_03` → 先问清楚她疼在哪、严不严重（care +7，trust +5）
- `ch1_06` → 保温杯灌满温水，再带上伞和外套（care +7，trust +4）
- `ch1_08` → 买一份热粥和热豆浆带上（care +6，trust +4）
- `ch2_02` → 先查一下做法和注意事项（care +7，trust +5）
- `ch2_05` → 盛出来放温，趁热喝但不烫口（care +6，trust +4）
- `ch2_07` → 拿个热水袋，再用毛巾裹一层（care +6，trust +4）
- `ch3_05` → 隔着衣服贴在小腹或后腰（care +7，trust +5）
- `ch3_07` → 去问药师，按说明选合适的药（care +7，trust +6）
- `ch3_09` → 拿一瓶温水或热饮（care +6，trust +4）
- `ch4_03` → 把热毛巾隔衣敷在她小腹上（care +7，trust +5）
- `ch4_06` → 问她想看电影还是听雨，陪她一起（care +6，trust +5）
- `ch4_10` → 认真听完，说「以后可以麻烦我」（care +6，trust +7）
- `ch5_02` → 煮一锅清淡的热汤面，少油少辣（care +6，trust +4）
- `ch5_04` → 会，而且下次我想做得更好（care +8，trust +6）
- `gate_final` → `end_gentle_01`（care = 92，trust = 68）
- 到达结局节点 `end_gentle` → **满分男友 · 温柔守护**（`end_gentle`）

**最终数值：care = 92，trust = 68**

### 笨拙但真诚（`end_sincere`）—— 前 11 个选择点选最佳，阳台谈心选「下次记得提前告诉我」

- `ch1_03` → 先问清楚她疼在哪、严不严重（care +7，trust +5）
- `ch1_06` → 保温杯灌满温水，再带上伞和外套（care +7，trust +4）
- `ch1_08` → 买一份热粥和热豆浆带上（care +6，trust +4）
- `ch2_02` → 先查一下做法和注意事项（care +7，trust +5）
- `ch2_05` → 盛出来放温，趁热喝但不烫口（care +6，trust +4）
- `ch2_07` → 拿个热水袋，再用毛巾裹一层（care +6，trust +4）
- `ch3_05` → 隔着衣服贴在小腹或后腰（care +7，trust +5）
- `ch3_07` → 去问药师，按说明选合适的药（care +7，trust +6）
- `ch3_09` → 拿一瓶温水或热饮（care +6，trust +4）
- `ch4_03` → 把热毛巾隔衣敷在她小腹上（care +7，trust +5）
- `ch4_06` → 问她想看电影还是听雨，陪她一起（care +6，trust +5）
- `ch4_10` → 说「下次记得提前告诉我」（care 0，trust -2）
- `ch5_02` → 煮一锅清淡的热汤面，少油少辣（care +6，trust +4）
- `ch5_04` → 会，而且下次我想做得更好（care +8，trust +6）
- `gate_final` → `end_sincere_01`（care = 86，trust = 59）
- 到达结局节点 `end_sincere` → **笨拙但真诚**（`end_sincere`）

**最终数值：care = 86，trust = 59**

### 渐入佳境（`end_learning`）—— 前三章全部认真，第四章起开始敷衍

- `ch1_03` → 先问清楚她疼在哪、严不严重（care +7，trust +5）
- `ch1_06` → 保温杯灌满温水，再带上伞和外套（care +7，trust +4）
- `ch1_08` → 买一份热粥和热豆浆带上（care +6，trust +4）
- `ch2_02` → 先查一下做法和注意事项（care +7，trust +5）
- `ch2_05` → 盛出来放温，趁热喝但不烫口（care +6，trust +4）
- `ch2_07` → 拿个热水袋，再用毛巾裹一层（care +6，trust +4）
- `ch3_05` → 隔着衣服贴在小腹或后腰（care +7，trust +5）
- `ch3_07` → 去问药师，按说明选合适的药（care +7，trust +6）
- `ch3_09` → 拿一瓶温水或热饮（care +6，trust +4）
- `ch4_03` → 让她自己躺着，我去打游戏（care -6，trust -5）
- `ch4_06` → 念叨一句「你怎么这么娇气」（care -5，trust -5）
- `ch4_10` → 说「下次记得提前告诉我」（care 0，trust -2）
- `ch5_02` → 点麻辣火锅，好好犒劳一下（care -4，trust -2）
- `ch5_04` → 到时候看情况吧（care -4，trust -4）
- `gate_final` → `end_learning_01`（care = 40，trust = 23）
- 到达结局节点 `end_learning` → **渐入佳境**（`end_learning`）

**最终数值：care = 40，trust = 23**

### 手忙脚乱（`end_chaos`）—— 全程选第 3 项（敷衍/手忙脚乱）

- `ch1_03` → 回一句：多喝热水，早点休息（care -5，trust -4）
- `ch1_06` → 先把这局游戏打完再说（care -6，trust -5）
- `ch1_08` → 顺手买两杯冰可乐（care -5，trust -3）
- `ch2_02` → 多放点糖，越甜越好喝（care -3，trust -2）
- `ch2_05` → 端过去再说，烫不烫她自己试（care 0，trust 0）
- `ch2_07` → 顺手把电视声音开大（care -3，trust -3）
- `ch3_05` → 拿不准，那就先不买了（care +1，trust 0）
- `ch3_07` → 是药三分毒，忍忍就过去了（care -4，trust -3）
- `ch3_09` → 不拿了，家里有白开水（care 0，trust 0）
- `ch4_03` → 让她自己躺着，我去打游戏（care -6，trust -5）
- `ch4_06` → 念叨一句「你怎么这么娇气」（care -5，trust -5）
- `ch4_10` → 说「下次记得提前告诉我」（care 0，trust -2）
- `ch5_02` → 随便吃点零食对付一下（care 0，trust -1）
- `ch5_04` → 到时候看情况吧（care -4，trust -4）
- `gate_final` → `end_chaos_01`（care = -40，trust = -37）
- 到达结局节点 `end_chaos` → **手忙脚乱**（`end_chaos`）

**最终数值：care = -40，trust = -37**

