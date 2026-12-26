# 音频交付状态（Audio Status）

> 生成日期：2026-12-26 ｜ 生成脚本：`scripts/audio/generate.cjs` ｜ 采样率 44.1kHz ｜ 编码：MP3（lamejs）

## 交付清单

| 文件 | 类型 | 氛围/说明 | 时长 | 体积 | 码率/声道 | 峰值 | 平均响度(RMS) | 状态 |
|---|---|---|---|---|---|---|---|---|
| `public/assets/audio/bgm_daily.mp3` | BGM | 日常、轻松：C 大调 100 BPM，16 小节。钢琴分解和弦 + 八音盒旋律 + 轻沙锤，清晨日常感。 | 38.40s | 600.4 KB | 128kbps / 立体声 | -3.5 dBFS | -17.0 dBFS | OK |
| `public/assets/audio/bgm_warm.mp3` | BGM | 温暖、厨房/照顾：F 大调 92 BPM，16 小节。尼龙吉他分解 + 柔和钢琴旋律 + 弦乐铺底，厨房烟火气。 | 41.74s | 652.7 KB | 128kbps / 立体声 | -3.5 dBFS | -16.9 dBFS | OK |
| `public/assets/audio/bgm_tender.mp3` | BGM | 温柔、陪伴：Eb 大调 72 BPM，12 小节。毡琴 + 弦乐 + 大提琴 + 八音盒点缀，安静陪伴。 | 40.00s | 625.7 KB | 128kbps / 立体声 | -3.5 dBFS | -16.7 dBFS | OK |
| `public/assets/audio/bgm_rain.mp3` | BGM | 雨天、安静：A 小调 66 BPM，12 小节。毡琴 + 弦乐 + 持续雨声底噪，适合沙发/阳台雨夜。 | 43.64s | 682.4 KB | 128kbps / 立体声 | -3.5 dBFS | -16.9 dBFS | OK |
| `public/assets/audio/bgm_ending.mp3` | BGM | 结局、释然温暖：C 大调 76 BPM，14 小节。钢琴 + 八音盒 + 弦乐渐强，温暖释然的收束。 | 44.21s | 691.4 KB | 128kbps / 立体声 | -3.5 dBFS | -17.1 dBFS | OK |
| `public/assets/audio/sfx_phone.mp3` | SFX | 手机震动 | 1.08s | 17.6 KB | 128kbps / 单声道 | -3.2 dBFS | -15.5 dBFS | OK |
| `public/assets/audio/sfx_click.mp3` | SFX | 轻点击 | 0.11s | 2.4 KB | 128kbps / 单声道 | -3.5 dBFS | -17.7 dBFS | OK |
| `public/assets/audio/sfx_page.mp3` | SFX | 翻页/推进 | 0.42s | 7.3 KB | 128kbps / 单声道 | -4.5 dBFS | -20.3 dBFS | OK |
| `public/assets/audio/sfx_heart.mp3` | SFX | 心动/加分 | 1.15s | 18.8 KB | 128kbps / 立体声 | -3.5 dBFS | -15.8 dBFS | OK |
| `public/assets/audio/sfx_door.mp3` | SFX | 开门 | 0.90s | 14.7 KB | 128kbps / 单声道 | -3.5 dBFS | -16.8 dBFS | OK |
| `public/assets/audio/sfx_kettle.mp3` | SFX | 水壶/倒水 | 2.20s | 35.1 KB | 128kbps / 立体声 | -3.5 dBFS | -19.0 dBFS | OK |
| `public/assets/audio/sfx_rain.mp3` | SFX | 雨声 | 6.00s | 94.3 KB | 128kbps / 立体声 | -4.0 dBFS | -17.3 dBFS | OK |

## 说明

- **扩展名**：全部为 `.mp3`，与 `docs/story-spec.md` 的路径约定一致（`assets/audio/{key}.mp3`）。
- **BGM 循环**：5 首 BGM 均按整数小节作曲；渲染时多生成约 3.4s 的混响/延音尾巴并折回开头，使首尾音乐与混响自然衔接。受 MP3 编码器帧延迟影响，浏览器 `<audio loop>` 播放时接缝处可能存在约 20–40ms 的极短间隙，属格式正常现象，不影响听感。
- **雨声**：`bgm_rain` 内嵌立体声雨声底噪（约低于音乐 9 dB，循环无缝）；`sfx_rain` 为独立 6s 立体声雨声（淡入 0.35s / 淡出 0.7s），可作环境音或叠加。
- **音量**：PCM 母带峰值 BGM 为 -3.5 dBFS、整体偏轻（解码后 RMS 约 -17.6 dBFS）；SFX 母带峰值 -3.2 ~ -4.5 dBFS。因 MP3 编码存在约 ±0.8dB 的峰值过冲，解码后实测峰值约 -3.0 ~ -4.0 dBFS。
- **SFX 编码**：全部为 128kbps MP3；单声道音效左右声道内容一致。
- **可复现**：见下方命令；生成仅依赖 `lamejs`，验证脚本另用 `mpg123-decoder`（devDependency），均安装在 `scripts/audio/node_modules`，不污染主工程。

## 复现命令

```bash
cd scripts/audio
npm install
npm run generate          # 生成全部 BGM + SFX 并重写本文件
npm run verify            # 用 mpg123 解码验证时长/峰值/削波/循环接缝
node generate.cjs bgm_daily   # 可选：只重新生成某一个 key
```

## 与故事/场景的对应建议

- `bgm_daily`：标题页、第一章清晨、便利店等轻松日常段落。
- `bgm_warm`：第二章厨房煮姜茶、照顾她的温暖段落。
- `bgm_tender`：第四章沙发陪伴、揉肚子、聊天等温柔段落。
- `bgm_rain`：雨天场景、阳台听雨、情绪安静的夜晚。
- `bgm_ending`：所有结局页（4 个结局通用），释然温暖。
- `sfx_phone` 消息提示 / `sfx_click` 按钮点击 / `sfx_page` 推进翻页 / `sfx_heart` 选择加分或心动瞬间 / `sfx_door` 开关门 / `sfx_kettle` 烧水倒水 / `sfx_rain` 雨声环境。
