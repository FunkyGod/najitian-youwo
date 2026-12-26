'use strict';
/**
 * 《那几天，有我》音频生成脚本
 * 生成 5 首可循环 BGM + 7 个 SFX，输出 MP3 到 public/assets/audio/，
 * 并写出 docs/audio-status.md。
 *
 * 运行：node generate.cjs  （在 scripts/audio 目录下，或 npm run generate）
 */

const fs = require('fs');
const path = require('path');
const S = require('./synth.cjs');
const { encodeMp3 } = require('./mp3.cjs');

const {
  SR,
  TAU,
  n,
  mulberry32,
  StereoBuf,
  synthPiano,
  synthGlock,
  synthPluck,
  synthPad,
  synthCello,
  synthBass,
  synthShaker,
  synthSoftKick,
  applyReverb,
  rms,
  peakOf,
  highpass,
  master,
  dbToLin,
  clamp,
} = S;

const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = path.join(ROOT, 'public/assets/audio');
const DOCS_DIR = path.join(ROOT, 'docs');
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(DOCS_DIR, { recursive: true });

/* ============================================================
 * 通用 BGM 渲染
 * ============================================================ */

function makeCtx(bpm, buf) {
  const beatSec = 60 / bpm;
  return {
    bpm,
    beatSec,
    buf,
    b2s: (beat) => beat * beatSec * SR,
  };
}

function playPiano(ctx, note, beat, durBeats, vel, pan = 0, opts = {}) {
  const midi = typeof note === 'string' ? n(note) : note;
  const wave = synthPiano(midi, durBeats * ctx.beatSec, { vel, ...opts });
  ctx.buf.addMono(ctx.b2s(beat), wave, 1, pan);
}

function playGlock(ctx, note, beat, durBeats, vel, pan = 0, opts = {}) {
  const midi = typeof note === 'string' ? n(note) : note;
  const wave = synthGlock(midi, durBeats * ctx.beatSec, { vel, ...opts });
  ctx.buf.addMono(ctx.b2s(beat), wave, 1, pan);
}

function playPluck(ctx, note, beat, durBeats, vel, pan = 0, opts = {}) {
  const midi = typeof note === 'string' ? n(note) : note;
  const wave = synthPluck(midi, durBeats * ctx.beatSec, { vel, ...opts });
  ctx.buf.addMono(ctx.b2s(beat), wave, 1, pan);
}

function playPad(ctx, note, beat, durBeats, vel, opts = {}) {
  const midi = typeof note === 'string' ? n(note) : note;
  const wave = synthPad(midi, durBeats * ctx.beatSec, { vel, ...opts });
  ctx.buf.addStereo(ctx.b2s(beat), wave.L, wave.R, 1);
}

function playCello(ctx, note, beat, durBeats, vel, pan = 0, opts = {}) {
  const midi = typeof note === 'string' ? n(note) : note;
  const wave = synthCello(midi, durBeats * ctx.beatSec, { vel, ...opts });
  ctx.buf.addMono(ctx.b2s(beat), wave, 1, pan);
}

function playBass(ctx, note, beat, durBeats, vel, opts = {}) {
  const midi = typeof note === 'string' ? n(note) : note;
  const wave = synthBass(midi, durBeats * ctx.beatSec, { vel, ...opts });
  ctx.buf.addMono(ctx.b2s(beat), wave, 1, 0);
}

function playShaker(ctx, beat, vel, pan = 0.25, seed = 1) {
  const wave = synthShaker(0.13, { vel, seed });
  ctx.buf.addMono(ctx.b2s(beat), wave, 1, pan);
}

function playKick(ctx, beat, vel, freq = 54) {
  const wave = synthSoftKick({ vel, freq });
  ctx.buf.addMono(ctx.b2s(beat), wave, 1, 0);
}

/**
 * 渲染可循环 BGM：多渲染 tail 秒混响尾巴并折回开头，实现无缝循环。
 */
function renderLoop(bpm, totalBeats, buildFn, opts = {}) {
  const loopSec = (totalBeats * 60) / bpm;
  const loopN = Math.round(loopSec * SR);
  const tailSec = opts.tail ?? 3.4;
  const tailN = Math.round(tailSec * SR);
  const buf = new StereoBuf(loopN + tailN);
  const ctx = makeCtx(bpm, buf);
  buildFn(ctx, loopSec);

  const wet = applyReverb(buf.L, buf.R, {
    wet: opts.wet ?? 0.3,
    room: opts.room ?? 0.87,
    damp: opts.damp ?? 0.28,
  });

  const L = new Float32Array(loopN);
  const R = new Float32Array(loopN);
  for (let i = 0; i < loopN; i++) {
    L[i] = wet.L[i] + (i + loopN < loopN + tailN ? wet.L[i + loopN] : 0);
    R[i] = wet.R[i] + (i + loopN < loopN + tailN ? wet.R[i + loopN] : 0);
  }
  if (opts.extra) opts.extra(L, R, loopN, loopSec);
  highpass(L, R, 26);
  master(L, R, { peakDb: opts.peakDb ?? -3.5 });
  return { L, R, duration: loopN / SR };
}

/* ============================================================
 * BGM 1 · bgm_daily —— 日常、轻松（C 大调，100 BPM，16 小节）
 * ============================================================ */

const DAILY_CHORDS = {
  C: ['C3', 'G3', 'C4', 'E4', 'G4'],
  'G/B': ['B2', 'G3', 'B3', 'D4', 'G4'],
  Am: ['A2', 'E3', 'A3', 'C4', 'E4'],
  F: ['F2', 'C3', 'F3', 'A3', 'C4'],
  Dm7: ['D3', 'A3', 'D4', 'F4', 'A4'],
  G: ['G2', 'D3', 'G3', 'B3', 'D4'],
  Em: ['E3', 'B3', 'E4', 'G4', 'B4'],
};

const DAILY_BARS = [
  'C', 'G/B', 'Am', 'F',
  'C', 'G/B', 'Am', 'F',
  'Dm7', 'G', 'Em', 'Am',
  'F', 'G', 'C', 'G',
];

// 每小节：[音符, 拍内起始, 时值拍]
const DAILY_MELODY = [
  [['E5', 0, 1], ['G5', 1, 0.5], ['A5', 1.5, 0.5], ['G5', 2, 1.5], ['E5', 3.5, 0.5]],
  [['D5', 0, 1], ['E5', 1, 1], ['G5', 2, 2]],
  [['C5', 0, 1], ['E5', 1, 0.5], ['A5', 1.5, 0.5], ['G5', 2, 1], ['E5', 3, 1]],
  [['F5', 0, 1.5], ['E5', 1.5, 0.5], ['C5', 2, 1], ['A4', 3, 1]],
  [['E5', 0, 0.5], ['G5', 0.5, 0.5], ['C6', 1, 1], ['A5', 2, 1], ['G5', 3, 1]],
  [['D5', 0, 1], ['G5', 1, 1], ['B5', 2, 1.5], ['G5', 3.5, 0.5]],
  [['A5', 0, 1], ['E5', 1, 1], ['C5', 2, 1], ['E5', 3, 1]],
  [['D5', 0, 1], ['E5', 1, 1], ['F5', 2, 1], ['G5', 3, 1]],
  [['A5', 0, 1], ['F5', 1, 0.5], ['D5', 1.5, 0.5], ['F5', 2, 1], ['A5', 3, 1]],
  [['G5', 0, 1], ['B5', 1, 1], ['D6', 2, 1.5], ['B5', 3.5, 0.5]],
  [['G5', 0, 1], ['E5', 1, 1], ['B4', 2, 1], ['E5', 3, 1]],
  [['C5', 0, 1], ['E5', 1, 1], ['A5', 2, 2]],
  [['A5', 0, 0.5], ['G5', 0.5, 0.5], ['F5', 1, 1], ['C5', 2, 1], ['F5', 3, 1]],
  [['G5', 0, 1], ['A5', 1, 1], ['B5', 2, 2]],
  [['C6', 0, 2], ['G5', 2, 1], ['E5', 3, 1]],
  [['D5', 0, 1.5], ['G5', 1.5, 1]],
];

function buildDaily() {
  return renderLoop(
    100,
    64,
    (ctx) => {
      const arpIdx = [0, 1, 2, 3, 4, 3, 2, 1];
      const arpVel = [0.34, 0.24, 0.26, 0.28, 0.3, 0.26, 0.24, 0.22];
      for (let bar = 0; bar < 16; bar++) {
        const base = bar * 4;
        const chord = DAILY_CHORDS[DAILY_BARS[bar]];
        // 钢琴分解和弦
        for (let e = 0; e < 8; e++) {
          const note = chord[arpIdx[e]];
          playPiano(ctx, note, base + e * 0.5, 0.55, arpVel[e] + (e === 0 ? 0.04 : 0), -0.16, {
            bright: 0.5,
            release: 0.5,
          });
        }
        // 贝斯
        playBass(ctx, chord[0], base, 1.7, 0.33);
        playBass(ctx, chord[0], base + 2, 1.5, 0.25);
        // 柔和铺底
        for (let k = 1; k <= 3; k++) {
          playPad(ctx, chord[k], base, 4, 0.1, { attack: 0.6, release: 1.0, cutoff: 900 });
        }
        // 沙锤（轻）
        playShaker(ctx, base + 0.5, 0.17, 0.28, bar * 10 + 1);
        playShaker(ctx, base + 1.5, 0.1, 0.24, bar * 10 + 2);
        playShaker(ctx, base + 2.5, 0.16, 0.28, bar * 10 + 3);
        playShaker(ctx, base + 3.5, 0.1, 0.24, bar * 10 + 4);

        // 主旋律：钢琴 + 八音盒轻叠
        for (const [note, b, d] of DAILY_MELODY[bar]) {
          playPiano(ctx, note, base + b, Math.max(d, 0.6), 0.52, 0.08, {
            bright: 0.6,
            release: 0.75,
          });
          const midi = n(note);
          const glockNote = midi + 12 <= 88 ? midi + 12 : midi;
          playGlock(ctx, glockNote, base + b, Math.max(d, 0.45), 0.19, -0.18, {
            release: 0.3,
          });
        }
      }
    },
    { wet: 0.28, room: 0.86, damp: 0.3 }
  );
}

/* ============================================================
 * BGM 2 · bgm_warm —— 温暖、厨房/照顾（F 大调，92 BPM，16 小节）
 * ============================================================ */

const WARM_CHORDS = {
  F: ['F2', 'C3', 'F3', 'A3', 'C4', 'F4'],
  'C/E': ['E2', 'C3', 'E3', 'G3', 'C4', 'E4'],
  Dm7: ['D3', 'A3', 'D4', 'F4', 'A4', 'C5'],
  Bb: ['Bb2', 'F3', 'Bb3', 'D4', 'F4', 'Bb4'],
  Gm7: ['G2', 'D3', 'G3', 'Bb3', 'D4', 'F4'],
  C: ['C3', 'G3', 'C4', 'E4', 'G4', 'C5'],
  Am: ['A2', 'E3', 'A3', 'C4', 'E4', 'A4'],
  Dm: ['D3', 'A3', 'D4', 'F4', 'A4', 'D5'],
};

const WARM_BARS = [
  'F', 'C/E', 'Dm7', 'Bb',
  'F', 'C/E', 'Dm7', 'Bb',
  'Gm7', 'C', 'Am', 'Dm',
  'Bb', 'C', 'F', 'C',
];

const WARM_MELODY = [
  [['C5', 0, 1], ['F5', 1, 1.5], ['E5', 2.5, 0.5], ['D5', 3, 1]],
  [['C5', 0, 1.5], ['D5', 1.5, 0.5], ['E5', 2, 2]],
  [['F5', 0, 1], ['A5', 1, 1], ['G5', 2, 1], ['F5', 3, 1]],
  [['D5', 0, 2], ['Bb4', 2, 1], ['D5', 3, 1]],
  [['C5', 0, 1], ['F5', 1, 1], ['A5', 2, 1.5], ['G5', 3.5, 0.5]],
  [['G5', 0, 1], ['E5', 1, 1], ['C5', 2, 2]],
  [['D5', 0, 1], ['F5', 1, 1], ['E5', 2, 1], ['D5', 3, 1]],
  [['Bb4', 0, 1], ['D5', 1, 1], ['F5', 2, 2]],
  [['G5', 0, 1], ['D5', 1, 1], ['Bb4', 2, 1], ['D5', 3, 1]],
  [['E5', 0, 1.5], ['D5', 1.5, 0.5], ['C5', 2, 2]],
  [['A4', 0, 1], ['C5', 1, 1], ['E5', 2, 1], ['A5', 3, 1]],
  [['F5', 0, 1.5], ['E5', 1.5, 0.5], ['D5', 2, 2]],
  [['Bb4', 0, 1], ['D5', 1, 1], ['F5', 2, 1], ['G5', 3, 1]],
  [['E5', 0, 1], ['D5', 1, 1], ['C5', 2, 2]],
  [['F5', 0, 2], ['C5', 2, 1], ['A4', 3, 1]],
  [['G4', 0, 1], ['C5', 1, 1], ['E5', 2, 1.5]],
];

function buildWarm() {
  return renderLoop(
    92,
    64,
    (ctx) => {
      const arpIdx = [0, 1, 2, 3, 4, 3, 2, 1];
      const arpVel = [0.4, 0.27, 0.3, 0.31, 0.34, 0.28, 0.26, 0.24];
      for (let bar = 0; bar < 16; bar++) {
        const base = bar * 4;
        const chord = WARM_CHORDS[WARM_BARS[bar]];
        // 尼龙吉他分解
        for (let e = 0; e < 8; e++) {
          const note = chord[arpIdx[e]];
          playPluck(ctx, note, base + e * 0.5, 0.62, arpVel[e], -0.2, {
            tau: 1.0,
            lp: 0.17,
          });
        }
        // 贝斯
        playBass(ctx, chord[0], base, 1.7, 0.33);
        playBass(ctx, chord[0], base + 2, 1.5, 0.25);
        // 轻心跳底鼓
        playKick(ctx, base, 0.15, 52);
        playKick(ctx, base + 2, 0.09, 52);
        // 弦乐铺底
        for (let k = 1; k <= 3; k++) {
          playPad(ctx, chord[k], base, 4, 0.11, { attack: 0.7, release: 1.2, cutoff: 950 });
        }
        // 钢琴主旋律
        for (const [note, b, d] of WARM_MELODY[bar]) {
          playPiano(ctx, note, base + b, Math.max(d, 0.7), 0.56, 0.12, {
            bright: 0.5,
            release: 0.85,
          });
        }
      }
    },
    { wet: 0.3, room: 0.87, damp: 0.3 }
  );
}

/* ============================================================
 * BGM 3 · bgm_tender —— 温柔、陪伴（Eb 大调，72 BPM，12 小节）
 * ============================================================ */

const TENDER_CHORDS = {
  Eb: ['Eb3', 'Bb3', 'Eb4', 'G4', 'Bb4'],
  'Bb/D': ['D3', 'Bb3', 'D4', 'F4', 'Bb4'],
  Cm7: ['C3', 'G3', 'C4', 'Eb4', 'G4', 'Bb4'],
  Abmaj7: ['Ab2', 'Eb3', 'Ab3', 'C4', 'Eb4', 'G4'],
  Fm7: ['F3', 'C4', 'F4', 'Ab4', 'C5'],
  Bb7: ['Bb2', 'F3', 'Bb3', 'D4', 'F4', 'Ab4'],
  Bb7sus: ['Bb2', 'F3', 'Bb3', 'Eb4', 'F4', 'Ab4'],
};

const TENDER_BARS = [
  'Eb', 'Bb/D', 'Cm7', 'Abmaj7',
  'Eb', 'Bb/D', 'Cm7', 'Abmaj7',
  'Fm7', 'Bb7', 'Eb', 'Bb7sus',
];

const TENDER_MELODY = [
  [['Eb5', 0, 1], ['G5', 1, 1.5], ['F5', 2.5, 0.5], ['Eb5', 3, 1]],
  [['D5', 0, 2], ['F5', 2, 1], ['D5', 3, 1]],
  [['Eb5', 0, 1], ['G5', 1, 1], ['C6', 2, 1.5], ['Bb5', 3.5, 0.5]],
  [['Ab5', 0, 1.5], ['G5', 1.5, 0.5], ['F5', 2, 1], ['Eb5', 3, 1]],
  [['G5', 0, 1], ['Bb5', 1, 1], ['Bb5', 2, 2]],
  [['F5', 0, 1], ['D5', 1, 1], ['Bb4', 2, 2]],
  [['C5', 0, 1], ['Eb5', 1, 1], ['G5', 2, 1], ['Bb5', 3, 1]],
  [['Ab5', 0, 1], ['G5', 1, 1], ['F5', 2, 1], ['Eb5', 3, 1]],
  [['F5', 0, 1], ['Ab5', 1, 1], ['C6', 2, 1], ['Ab5', 3, 1]],
  [['G5', 0, 1], ['F5', 1, 1], ['D5', 2, 1.5]],
  [['Eb5', 0, 2], ['G5', 2, 1], ['Bb5', 3, 1]],
  [['Ab5', 0, 1], ['G5', 1, 1], ['F5', 2, 2]],
];

function buildTender() {
  return renderLoop(
    72,
    48,
    (ctx) => {
      const arpIdx = [0, 1, 2, 3, 4, 3, 2, 1];
      const arpVel = [0.3, 0.19, 0.21, 0.23, 0.25, 0.21, 0.19, 0.17];
      for (let bar = 0; bar < 12; bar++) {
        const base = bar * 4;
        const chord = TENDER_CHORDS[TENDER_BARS[bar]];
        // 毡琴分解和弦
        for (let e = 0; e < 8; e++) {
          const note = chord[arpIdx[e]];
          playPiano(ctx, note, base + e * 0.5, 0.6, arpVel[e], -0.15, {
            bright: 0.36,
            release: 1.1,
          });
        }
        // 弦乐铺底
        for (let k = 1; k <= 4; k++) {
          playPad(ctx, chord[k], base, 4, 0.17, { attack: 1.0, release: 1.5, cutoff: 1000 });
        }
        // 大提琴低音线条
        playCello(ctx, chord[0], base, 3.6, 0.13, 0.05, { cutoff: 900, attack: 0.45, release: 0.7 });
        // 贝斯
        playBass(ctx, chord[0], base, 2.6, 0.22);
        playBass(ctx, chord[0], base + 2.5, 1.3, 0.15);
        // 钢琴主旋律 + 八音盒点缀
        for (const [note, b, d] of TENDER_MELODY[bar]) {
          playPiano(ctx, note, base + b, Math.max(d, 0.8), 0.52, 0.1, {
            bright: 0.55,
            release: 0.95,
          });
          if (d >= 1) {
            const midi = n(note);
            const gn = midi + 12 <= 88 ? midi + 12 : midi;
            playGlock(ctx, gn, base + b, Math.max(d, 0.6), 0.14, 0.2, { release: 0.4 });
          }
        }
      }
    },
    { wet: 0.34, room: 0.88, damp: 0.26 }
  );
}

/* ============================================================
 * BGM 4 · bgm_rain —— 雨天、安静（A 小调，66 BPM，12 小节 + 雨声）
 * ============================================================ */

const RAIN_CHORDS = {
  Am: ['A2', 'E3', 'A3', 'C4', 'E4'],
  F: ['F2', 'C3', 'F3', 'A3', 'C4', 'E4'],
  C: ['C3', 'G3', 'C4', 'E4', 'G4'],
  G: ['G2', 'D3', 'G3', 'B3', 'D4'],
  Dm7: ['D3', 'A3', 'D4', 'F4', 'A4', 'C5'],
  Em: ['E3', 'B3', 'E4', 'G4', 'B4'],
  'C/E': ['E2', 'C3', 'E3', 'G3', 'C4', 'E4'],
  Esus4: ['E3', 'B3', 'E4', 'A4', 'B4'],
};

const RAIN_BARS = [
  'Am', 'F', 'C', 'G',
  'Am', 'F', 'Dm7', 'Em',
  'F', 'C/E', 'Dm7', 'Esus4',
];

const RAIN_MELODY = [
  [['E5', 0, 2], ['A5', 2, 1], ['G5', 3, 1]],
  [['F5', 0, 1.5], ['E5', 1.5, 0.5], ['C5', 2, 2]],
  [['E5', 0, 2], ['G5', 2, 1], ['E5', 3, 1]],
  [['D5', 0, 2], ['B4', 2, 2]],
  [['A4', 0, 1], ['C5', 1, 1], ['E5', 2, 1], ['A5', 3, 1]],
  [['F5', 0, 1], ['A5', 1, 1], ['G5', 2, 2]],
  [['F5', 0, 1], ['E5', 1, 1], ['D5', 2, 1], ['F5', 3, 1]],
  [['E5', 0, 2], ['B4', 2, 2]],
  [['C5', 0, 1], ['F5', 1, 1], ['A5', 2, 1], ['G5', 3, 1]],
  [['E5', 0, 1], ['G5', 1, 1], ['E5', 2, 2]],
  [['D5', 0, 1], ['F5', 1, 1], ['A5', 2, 1], ['F5', 3, 1]],
  [['E5', 0, 2], ['B4', 2, 1]],
];

function makeRain(durationSec, opts = {}) {
  const N = Math.round(durationSec * SR);
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  const loop = !!opts.loop;
  const rnd = mulberry32(opts.seed ?? 777);
  const lfoCycles = loop ? Math.max(1, Math.round(durationSec * 0.07)) : 0;

  for (const [ch, seedOff] of [[L, 0], [R, 1]]) {
    // 雨声主体：白噪声 → 带通（300Hz ~ 2200Hz），叠加一点低频"雨幕"体感
    let lpHi = 0;
    let lpLo = 0;
    let lpBody = 0;
    const kHi = 1 - Math.exp((-TAU * 2200) / SR);
    const kLo = 1 - Math.exp((-TAU * 320) / SR);
    const kBody = 1 - Math.exp((-TAU * 480) / SR);
    for (let i = 0; i < N; i++) {
      const x = rnd() * 2 - 1;
      lpHi += kHi * (x - lpHi);
      lpLo += kLo * (x - lpLo);
      lpBody += kBody * (x - lpBody);
      const band = lpHi - lpLo;
      const t = i / SR;
      const lfo = loop
        ? 0.8 + 0.2 * Math.sin((TAU * lfoCycles * i) / N + seedOff * 1.7)
        : 0.8 + 0.2 * Math.sin(TAU * 0.12 * t + seedOff * 1.7);
      ch[i] = band * 0.85 * lfo + lpBody * 0.22 * lfo;
    }
  }

  // 雨滴：随机高频短音，带声像
  const dropCount = Math.floor(durationSec * (opts.density ?? 20));
  for (let d = 0; d < dropCount; d++) {
    const start = Math.floor(rnd() * N);
    const f = 900 + rnd() * 2400;
    const tau = 0.003 + rnd() * 0.006;
    const amp = 0.1 + rnd() * 0.45;
    const pan = rnd() * 2 - 1;
    const len = Math.floor(tau * 6 * SR);
    const gl = pan <= 0 ? 1 : 1 - pan;
    const gr = pan >= 0 ? 1 : 1 + pan;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const v = Math.sin(TAU * f * t) * Math.exp(-t / tau) * amp;
      let idx = start + i;
      if (loop) idx = idx % N;
      else if (idx >= N) break;
      L[idx] += v * gl * 0.4;
      R[idx] += v * gr * 0.4;
    }
  }

  // 归一化 RMS 到 1，方便按目标 RMS 混合
  const r = Math.sqrt((rms(L) ** 2 + rms(R) ** 2) / 2) || 1;
  for (let i = 0; i < N; i++) {
    L[i] /= r;
    R[i] /= r;
  }
  return { L, R };
}

function buildRain() {
  return renderLoop(
    66,
    48,
    (ctx) => {
      const arpIdx = [0, 1, 2, 3, 4, 3, 2, 1];
      const arpVel = [0.22, 0.15, 0.16, 0.17, 0.19, 0.16, 0.15, 0.14];
      for (let bar = 0; bar < 12; bar++) {
        const base = bar * 4;
        const chord = RAIN_CHORDS[RAIN_BARS[bar]];
        for (let e = 0; e < 8; e++) {
          const note = chord[arpIdx[e]];
          playPiano(ctx, note, base + e * 0.5, 0.7, arpVel[e], -0.12, {
            bright: 0.34,
            release: 1.3,
          });
        }
        for (let k = 1; k <= 4; k++) {
          playPad(ctx, chord[k], base, 4, 0.17, { attack: 1.2, release: 1.8, cutoff: 900 });
        }
        playBass(ctx, chord[0], base, 3.0, 0.23);
        playBass(ctx, chord[0], base + 2.5, 1.2, 0.15);
        for (const [note, b, d] of RAIN_MELODY[bar]) {
          playPiano(ctx, note, base + b, Math.max(d, 0.9), 0.45, 0.12, {
            bright: 0.45,
            release: 1.15,
          });
        }
      }
    },
    {
      wet: 0.34,
      room: 0.88,
      damp: 0.26,
      extra: (L, R, loopN, loopSec) => {
        // 雨声底噪：以音乐 RMS 为基准，约低 9~10 dB
        const musicRms = Math.sqrt((rms(L) ** 2 + rms(R) ** 2) / 2);
        const rain = makeRain(loopSec, { loop: true, seed: 2024, density: 18 });
        const targetRms = musicRms * 0.34;
        for (let i = 0; i < loopN; i++) {
          L[i] += rain.L[i] * targetRms;
          R[i] += rain.R[i] * targetRms;
        }
      },
    }
  );
}

/* ============================================================
 * BGM 5 · bgm_ending —— 结局、释然温暖（C 大调，76 BPM，14 小节）
 * ============================================================ */

const ENDING_CHORDS = {
  C: ['C3', 'G3', 'C4', 'E4', 'G4', 'C5'],
  'G/B': ['B2', 'G3', 'B3', 'D4', 'G4', 'B4'],
  Am: ['A2', 'E3', 'A3', 'C4', 'E4', 'A4'],
  F: ['F2', 'C3', 'F3', 'A3', 'C4', 'F4'],
  G: ['G2', 'D3', 'G3', 'B3', 'D4', 'G4'],
  Dm7: ['D3', 'A3', 'D4', 'F4', 'A4', 'C5'],
  Em: ['E3', 'B3', 'E4', 'G4', 'B4', 'E5'],
};

const ENDING_BARS = [
  'C', 'G/B', 'Am', 'F',
  'C', 'G', 'Am', 'F',
  'Dm7', 'G', 'Em', 'Am',
  'F', 'G',
];

const ENDING_MELODY = [
  [['E5', 0, 1], ['G5', 1, 1], ['C6', 2, 1.5], ['B5', 3.5, 0.5]],
  [['A5', 0, 1], ['G5', 1, 1], ['D5', 2, 2]],
  [['E5', 0, 1], ['A5', 1, 1], ['C6', 2, 1], ['B5', 3, 1]],
  [['A5', 0, 1.5], ['G5', 1.5, 0.5], ['F5', 2, 2]],
  [['E5', 0, 1], ['G5', 1, 1], ['C6', 2, 1.5], ['B5', 3.5, 0.5]],
  [['D6', 0, 1.5], ['B5', 1.5, 0.5], ['G5', 2, 2]],
  [['A5', 0, 1], ['C6', 1, 1], ['B5', 2, 1], ['A5', 3, 1]],
  [['G5', 0, 1], ['F5', 1, 1], ['E5', 2, 1], ['D5', 3, 1]],
  [['F5', 0, 1], ['A5', 1, 1], ['C6', 2, 1.5], ['A5', 3.5, 0.5]],
  [['B5', 0, 1], ['D6', 1, 1], ['B5', 2, 1], ['G5', 3, 1]],
  [['G5', 0, 1], ['E5', 1, 1], ['B4', 2, 1], ['E5', 3, 1]],
  [['A4', 0, 1], ['C5', 1, 1], ['E5', 2, 1], ['A5', 3, 1]],
  [['A5', 0, 1], ['G5', 1, 1], ['F5', 2, 1], ['A5', 3, 1]],
  [['G5', 0, 2], ['D5', 2, 1], ['B4', 3, 1]],
];

function buildEnding() {
  return renderLoop(
    76,
    56,
    (ctx) => {
      const arpIdx = [0, 1, 2, 3, 4, 3, 2, 1];
      for (let bar = 0; bar < 14; bar++) {
        const base = bar * 4;
        const chord = ENDING_CHORDS[ENDING_BARS[bar]];
        const lift = bar >= 8 ? 1 : 0;
        const arpVel = [0.32, 0.21, 0.23, 0.25, 0.27, 0.23, 0.21, 0.19].map(
          (v) => v + lift * 0.04
        );
        for (let e = 0; e < 8; e++) {
          const note = chord[arpIdx[e]];
          playPiano(ctx, note, base + e * 0.5, 0.6, arpVel[e], -0.15, {
            bright: 0.55,
            release: 0.9,
          });
        }
        for (let k = 1; k <= 4; k++) {
          playPad(ctx, chord[k], base, 4, lift ? 0.21 : 0.17, {
            attack: 0.8,
            release: 1.5,
            cutoff: 1050,
          });
        }
        playBass(ctx, chord[0], base, 1.8, 0.33 + lift * 0.03);
        playBass(ctx, chord[0], base + 2, 1.5, 0.25 + lift * 0.03);
        if (lift) {
          playCello(ctx, chord[0], base, 3.6, 0.13, 0.05, {
            cutoff: 1000,
            attack: 0.4,
            release: 0.7,
          });
        }
        for (const [note, b, d] of ENDING_MELODY[bar]) {
          playPiano(ctx, note, base + b, Math.max(d, 0.75), 0.58, 0.1, {
            bright: 0.6,
            release: 0.85,
          });
          const midi = n(note);
          const gn = midi + 12 <= 88 ? midi + 12 : midi;
          playGlock(ctx, gn, base + b, Math.max(d, 0.5), 0.19, 0.22, { release: 0.35 });
        }
      }
    },
    { wet: 0.33, room: 0.88, damp: 0.27 }
  );
}

/* ============================================================
 * SFX
 * ============================================================ */

function toStereo(mono) {
  return { L: mono, R: mono.slice() };
}

function normalizeMono(arr, peakDb) {
  const p = peakOf(arr);
  const target = dbToLin(peakDb);
  const s = p > 1e-9 ? target / p : 1;
  for (let i = 0; i < arr.length; i++) arr[i] *= s;
  return arr;
}

/** sfx_click：轻点击（约 0.1s） */
function makeClick() {
  const N = Math.floor(0.11 * SR);
  const out = new Float32Array(N);
  const rnd = mulberry32(11);
  let lp = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const att = Math.min(1, t / 0.0015);
    let s =
      Math.sin(TAU * 940 * t) * Math.exp(-t / 0.018) +
      0.32 * Math.sin(TAU * 1880 * t) * Math.exp(-t / 0.008) +
      0.14 * Math.sin(TAU * 2820 * t) * Math.exp(-t / 0.0045);
    s *= att * 0.6;
    const tick = (rnd() * 2 - 1) * 0.05 * Math.exp(-t / 0.0025);
    lp += 0.55 * (s + tick - lp);
    out[i] = lp;
  }
  const fadeN = Math.floor(0.01 * SR);
  for (let i = 0; i < fadeN; i++) out[N - 1 - i] *= i / fadeN;
  normalizeMono(out, -3.5);
  return toStereo(out);
}

/** sfx_page：翻页 / 推进（约 0.42s，纸张掠过声） */
function makePage() {
  const N = Math.floor(0.42 * SR);
  const out = new Float32Array(N);
  const rnd = mulberry32(23);
  let low = 0;
  let band = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const fc = 600 + 2600 * Math.exp(-Math.pow((t - 0.09) / 0.13, 2));
    const f = 2 * Math.sin((Math.PI * Math.min(fc, 6000)) / SR);
    const q = 0.75;
    const x = rnd() * 2 - 1;
    const high = x - low - q * band;
    band += f * high;
    low += f * band;
    const env =
      Math.min(1, t / 0.018) *
      (Math.exp(-t / 0.1) + 0.35 * Math.exp(-Math.pow((t - 0.17) / 0.06, 2)));
    out[i] = band * env;
  }
  // 起点一点点低频"推动感"
  for (let i = 0; i < Math.floor(0.08 * SR); i++) {
    const t = i / SR;
    out[i] += Math.sin(TAU * 170 * t) * Math.exp(-t / 0.02) * 0.12;
  }
  const fadeN = Math.floor(0.03 * SR);
  for (let i = 0; i < fadeN; i++) out[N - 1 - i] *= i / fadeN;
  normalizeMono(out, -4.5);
  return toStereo(out);
}

/** sfx_heart：心动 / 加分（约 1.1s，八音盒上行三连音） */
function makeHeart() {
  const dur = 1.15;
  const buf = new StereoBuf(Math.round(dur * SR));
  const notes = [
    ['E6', 0.0, 0.5, 0.62, -0.12],
    ['G6', 0.085, 0.5, 0.58, 0.05],
    ['C7', 0.17, 0.7, 0.72, 0.15],
  ];
  for (const [name, t, d, vel, pan] of notes) {
    const wave = synthGlock(n(name), d, { vel, release: 0.5 });
    buf.addMono(t * SR, wave, 1, pan);
  }
  // 温暖底色
  const sub = synthBass(n('E5'), 0.5, { vel: 0.16, tau: 0.5, release: 0.2 });
  buf.addMono(0, sub, 1, 0);
  const wet = applyReverb(buf.L, buf.R, { wet: 0.16, room: 0.8, damp: 0.35 });
  const L = wet.L;
  const R = wet.R;
  const p = Math.max(peakOf(L), peakOf(R));
  const s = p > 1e-9 ? dbToLin(-3.5) / p : 1;
  for (let i = 0; i < L.length; i++) {
    L[i] *= s;
    R[i] *= s;
  }
  return { L, R };
}

/** sfx_phone：手机震动（约 1.05s，两段嗡嗡） */
function makePhone() {
  const dur = 1.08;
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  const rnd = mulberry32(37);
  const bursts = [
    [0.03, 0.32],
    [0.47, 0.76],
  ];
  let lp = 0;
  let lp2 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 0;
    for (const [a, b] of bursts) {
      if (t >= a && t <= b) {
        const rise = Math.min(1, (t - a) / 0.02);
        const fall = Math.min(1, (b - t) / 0.035);
        env = Math.max(env, Math.min(rise, fall));
      }
    }
    if (env <= 0) continue;
    const am = 0.55 + 0.45 * Math.sin(TAU * 31 * t);
    const s =
      Math.sin(TAU * 168 * t) * 0.6 +
      Math.sin(TAU * 336 * t) * 0.26 +
      Math.sin(TAU * 84 * t) * 0.22;
    const nz = (rnd() * 2 - 1) * 0.05;
    const v = (s * am + nz) * env;
    lp += 0.25 * (v - lp);
    lp2 += 0.4 * (lp - lp2);
    out[i] = lp2;
  }
  const fadeN = Math.floor(0.02 * SR);
  for (let i = 0; i < fadeN; i++) out[N - 1 - i] *= i / fadeN;
  normalizeMono(out, -3.2);
  return toStereo(out);
}

/** sfx_door：开门（约 0.85s，门锁 + 轻吱呀 + 气流） */
function makeDoor() {
  const dur = 0.9;
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  const rnd = mulberry32(53);
  // 门锁 "咔哒"
  for (let i = 0; i < Math.floor(0.12 * SR); i++) {
    const t = i / SR;
    const v =
      (rnd() * 2 - 1) * 0.34 * Math.exp(-t / 0.006) +
      Math.sin(TAU * 1350 * t) * 0.2 * Math.exp(-t / 0.012) +
      Math.sin(TAU * 620 * t) * 0.26 * Math.exp(-t / 0.02);
    out[i] += v;
  }
  // 轻吱呀（0.07 ~ 0.58s）
  const c0 = 0.07;
  const c1 = 0.58;
  const n0 = Math.floor(c0 * SR);
  const n1 = Math.floor(c1 * SR);
  for (let i = n0; i < n1 && i < N; i++) {
    const t = i / SR;
    const u = (t - c0) / (c1 - c0);
    const env = Math.pow(Math.sin(Math.PI * u), 1.5);
    const f = 165 + 55 * u + 12 * Math.sin(TAU * 3.2 * t);
    let ph = 0;
    // 直接相位近似（频率缓变，累计相位用积分）
    ph = TAU * (165 * (t - c0) + (55 / 2 / (c1 - c0)) * Math.pow(t - c0, 2));
    const creak =
      Math.sin(ph) * 0.55 +
      Math.sin(ph * 2) * 0.22 +
      Math.sin(ph * 3.02) * 0.1 +
      (rnd() * 2 - 1) * 0.08;
    out[i] += creak * env * 0.62;
  }
  // 开门气流（柔和噪声）
  let lp = 0;
  for (let i = Math.floor(0.1 * SR); i < Math.floor(0.7 * SR) && i < N; i++) {
    const t = i / SR;
    const env = Math.sin(Math.PI * clamp((t - 0.1) / 0.6, 0, 1)) ** 1.2;
    lp += 0.06 * (rnd() * 2 - 1 - lp);
    out[i] += lp * env * 1.5;
  }
  // 轻合页回弹 "咚"
  const th = Math.floor(0.66 * SR);
  for (let i = 0; th + i < N && i < Math.floor(0.2 * SR); i++) {
    const t = i / SR;
    const v = Math.sin(TAU * 86 * t) * Math.exp(-t / 0.07) * 0.62;
    out[th + i] += v;
  }
  const fadeN = Math.floor(0.04 * SR);
  for (let i = 0; i < fadeN; i++) out[N - 1 - i] *= i / fadeN;
  normalizeMono(out, -3.5);
  return toStereo(out);
}

/** sfx_kettle：水壶 / 倒水（约 2.2s） */
function makeKettle() {
  const dur = 2.2;
  const N = Math.round(dur * SR);
  const buf = new StereoBuf(N);
  const rnd = mulberry32(71);
  // 倒水主体：带通噪声 + 缓慢起伏
  for (const [chIdx, seedOff] of [[0, 0], [1, 1]]) {
    let low = 0;
    let band = 0;
    let lp = 0;
    const arr = chIdx === 0 ? buf.L : buf.R;
    const r = mulberry32(71 + seedOff * 101);
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      const fc = 1150 + 350 * Math.sin(TAU * 0.7 * t + seedOff);
      const f = 2 * Math.sin((Math.PI * fc) / SR);
      const q = 0.65;
      const x = r() * 2 - 1;
      const high = x - low - q * band;
      band += f * high;
      low += f * band;
      lp += 0.04 * (x - lp);
      // 注水包络：0.15s 渐入，1.75s 开始渐出
      let env = 1;
      if (t < 0.18) env = t / 0.18;
      if (t > 1.75) env = Math.max(0, 1 - (t - 1.75) / 0.42);
      const flow = 0.82 + 0.18 * Math.sin(TAU * 2.3 * t + seedOff * 2.1);
      arr[i] += (band * 0.7 + lp * 0.25) * env * flow * 0.55;
    }
  }
  // 水泡：随机短促上滑音
  let t = 0.06;
  while (t < 1.9) {
    t += 0.018 + rnd() * 0.05;
    const f0 = 520 + rnd() * 1400;
    const tau = 0.008 + rnd() * 0.014;
    const amp = 0.08 + rnd() * 0.3;
    const pan = rnd() * 1.2 - 0.6;
    const len = Math.floor(tau * 7 * SR);
    const wave = new Float32Array(len);
    let ph = 0;
    for (let i = 0; i < len; i++) {
      const tt = i / SR;
      const f = f0 * (1 + 1.2 * (tt / (tau * 7)));
      ph += (TAU * f) / SR;
      wave[i] = Math.sin(ph) * Math.exp(-tt / tau) * amp;
    }
    buf.addMono(t * SR, wave, 1, pan);
  }
  // 开头一点蒸汽嘶声
  for (let i = 0; i < Math.floor(0.35 * SR); i++) {
    const tt = i / SR;
    const env = Math.sin(Math.PI * clamp(tt / 0.35, 0, 1));
    const v = (rnd() * 2 - 1) * 0.08 * env;
    buf.L[i] += v;
    buf.R[i] += v * 0.8;
  }
  // 极轻混响
  const wet = applyReverb(buf.L, buf.R, { wet: 0.1, room: 0.78, damp: 0.4 });
  const L = wet.L;
  const R = wet.R;
  const p = Math.max(peakOf(L), peakOf(R));
  const s = p > 1e-9 ? dbToLin(-3.5) / p : 1;
  for (let i = 0; i < N; i++) {
    L[i] *= s;
    R[i] *= s;
  }
  // 首尾淡入淡出
  const fi = Math.floor(0.01 * SR);
  const fo = Math.floor(0.05 * SR);
  for (let i = 0; i < fi; i++) {
    L[i] *= i / fi;
    R[i] *= i / fi;
  }
  for (let i = 0; i < fo; i++) {
    L[N - 1 - i] *= i / fo;
    R[N - 1 - i] *= i / fo;
  }
  return { L, R };
}

/** sfx_rain：雨声 6s（立体声，可作环境音） */
function makeRainSfx() {
  const dur = 6.0;
  const rain = makeRain(dur, { loop: false, seed: 909, density: 24 });
  const N = Math.round(dur * SR);
  const L = rain.L;
  const R = rain.R;
  // 音量包络：0.35s 淡入，0.7s 淡出
  const fi = Math.floor(0.35 * SR);
  const fo = Math.floor(0.7 * SR);
  for (let i = 0; i < fi; i++) {
    const g = i / fi;
    L[i] *= g;
    R[i] *= g;
  }
  for (let i = 0; i < fo; i++) {
    const g = i / fo;
    L[N - 1 - i] *= g;
    R[N - 1 - i] *= g;
  }
  const p = Math.max(peakOf(L), peakOf(R));
  const s = p > 1e-9 ? dbToLin(-4.0) / p : 1;
  for (let i = 0; i < N; i++) {
    L[i] *= s;
    R[i] *= s;
  }
  return { L, R };
}

/* ============================================================
 * 主流程：生成、编码、统计、写文档
 * ============================================================ */

const BGM_SPECS = [
  {
    key: 'bgm_daily',
    title: '日常、轻松',
    build: buildDaily,
    kbps: 128,
    desc: 'C 大调 100 BPM，16 小节。钢琴分解和弦 + 八音盒旋律 + 轻沙锤，清晨日常感。',
  },
  {
    key: 'bgm_warm',
    title: '温暖、厨房/照顾',
    build: buildWarm,
    kbps: 128,
    desc: 'F 大调 92 BPM，16 小节。尼龙吉他分解 + 柔和钢琴旋律 + 弦乐铺底，厨房烟火气。',
  },
  {
    key: 'bgm_tender',
    title: '温柔、陪伴',
    build: buildTender,
    kbps: 128,
    desc: 'Eb 大调 72 BPM，12 小节。毡琴 + 弦乐 + 大提琴 + 八音盒点缀，安静陪伴。',
  },
  {
    key: 'bgm_rain',
    title: '雨天、安静',
    build: buildRain,
    kbps: 128,
    desc: 'A 小调 66 BPM，12 小节。毡琴 + 弦乐 + 持续雨声底噪，适合沙发/阳台雨夜。',
  },
  {
    key: 'bgm_ending',
    title: '结局、释然温暖',
    build: buildEnding,
    kbps: 128,
    desc: 'C 大调 76 BPM，14 小节。钢琴 + 八音盒 + 弦乐渐强，温暖释然的收束。',
  },
];

const SFX_SPECS = [
  { key: 'sfx_phone', title: '手机震动', build: makePhone, kbps: 128, mono: true },
  { key: 'sfx_click', title: '轻点击', build: makeClick, kbps: 128, mono: true },
  { key: 'sfx_page', title: '翻页/推进', build: makePage, kbps: 128, mono: true },
  { key: 'sfx_heart', title: '心动/加分', build: makeHeart, kbps: 128, mono: false },
  { key: 'sfx_door', title: '开门', build: makeDoor, kbps: 128, mono: true },
  { key: 'sfx_kettle', title: '水壶/倒水', build: makeKettle, kbps: 128, mono: false },
  { key: 'sfx_rain', title: '雨声', build: makeRainSfx, kbps: 128, mono: false },
];

function analyze(L, R) {
  const p = Math.max(peakOf(L), peakOf(R));
  const r = Math.sqrt((rms(L) ** 2 + rms(R) ** 2) / 2);
  return {
    peakDb: 20 * Math.log10(Math.max(p, 1e-9)),
    rmsDb: 20 * Math.log10(Math.max(r, 1e-9)),
  };
}

function fmtSize(bytes) {
  return (bytes / 1024).toFixed(1) + ' KB';
}

function main() {
  const only = process.argv[2] ? process.argv[2] : null; // 可只生成单个 key
  const rows = [];
  const t0 = Date.now();

  for (const spec of BGM_SPECS) {
    if (only && spec.key !== only) continue;
    const t = Date.now();
    const { L, R, duration } = spec.build();
    const stats = analyze(L, R);
    const mp3 = encodeMp3(L, R, { kbps: spec.kbps, mono: false, sampleRate: SR });
    const file = path.join(OUT_DIR, spec.key + '.mp3');
    fs.writeFileSync(file, mp3);
    const bytes = fs.statSync(file).size;
    const ok = bytes < 800 * 1024 && duration >= 30 && duration <= 60;
    rows.push({
      key: spec.key,
      type: 'BGM',
      title: spec.title,
      duration,
      bytes,
      kbps: spec.kbps,
      channels: '立体声',
      peakDb: stats.peakDb,
      rmsDb: stats.rmsDb,
      status: ok ? 'OK' : 'CHECK',
      desc: spec.desc,
      ms: Date.now() - t,
    });
    console.log(
      `[BGM] ${spec.key}.mp3  ${duration.toFixed(2)}s  ${fmtSize(bytes)}  peak ${stats.peakDb.toFixed(2)}dB  rms ${stats.rmsDb.toFixed(2)}dB  ${Date.now() - t}ms`
    );
  }

  for (const spec of SFX_SPECS) {
    if (only && spec.key !== only) continue;
    const t = Date.now();
    const { L, R } = spec.build();
    const duration = L.length / SR;
    const stats = analyze(L, R);
    const mp3 = encodeMp3(L, R, { kbps: spec.kbps, mono: spec.mono, sampleRate: SR });
    const file = path.join(OUT_DIR, spec.key + '.mp3');
    fs.writeFileSync(file, mp3);
    const bytes = fs.statSync(file).size;
    const ok = bytes < 100 * 1024;
    rows.push({
      key: spec.key,
      type: 'SFX',
      title: spec.title,
      duration,
      bytes,
      kbps: spec.kbps,
      channels: spec.mono ? '单声道' : '立体声',
      peakDb: stats.peakDb,
      rmsDb: stats.rmsDb,
      status: ok ? 'OK' : 'CHECK',
      desc: '',
      ms: Date.now() - t,
    });
    console.log(
      `[SFX] ${spec.key}.mp3  ${duration.toFixed(2)}s  ${fmtSize(bytes)}  peak ${stats.peakDb.toFixed(2)}dB  rms ${stats.rmsDb.toFixed(2)}dB  ${Date.now() - t}ms`
    );
  }

  console.log(`total ${((Date.now() - t0) / 1000).toFixed(1)}s`);

  if (only) return;

  // 写 docs/audio-status.md
  const now = new Date().toISOString().slice(0, 10);
  const lines = [];
  lines.push('# 音频交付状态（Audio Status）');
  lines.push('');
  lines.push(`> 生成日期：${now} ｜ 生成脚本：\`scripts/audio/generate.cjs\` ｜ 采样率 44.1kHz ｜ 编码：MP3（lamejs）`);
  lines.push('');
  lines.push('## 交付清单');
  lines.push('');
  lines.push('| 文件 | 类型 | 氛围/说明 | 时长 | 体积 | 码率/声道 | 峰值 | 平均响度(RMS) | 状态 |');
  lines.push('|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    lines.push(
      `| \`public/assets/audio/${r.key}.mp3\` | ${r.type} | ${r.title}${r.desc ? '：' + r.desc : ''} | ${r.duration.toFixed(2)}s | ${fmtSize(r.bytes)} | ${r.kbps}kbps / ${r.channels} | ${r.peakDb.toFixed(1)} dBFS | ${r.rmsDb.toFixed(1)} dBFS | ${r.status} |`
    );
  }
  lines.push('');
  lines.push('## 说明');
  lines.push('');
  lines.push('- **扩展名**：全部为 `.mp3`，与 `docs/story-spec.md` 的路径约定一致（`assets/audio/{key}.mp3`）。');
  lines.push('- **BGM 循环**：5 首 BGM 均按整数小节作曲；渲染时多生成约 3.4s 的混响/延音尾巴并折回开头，使首尾音乐与混响自然衔接。受 MP3 编码器帧延迟影响，浏览器 `<audio loop>` 播放时接缝处可能存在约 20–40ms 的极短间隙，属格式正常现象，不影响听感。');
  lines.push('- **雨声**：`bgm_rain` 内嵌立体声雨声底噪（约低于音乐 9 dB，循环无缝）；`sfx_rain` 为独立 6s 立体声雨声（淡入 0.35s / 淡出 0.7s），可作环境音或叠加。');
  lines.push('- **音量**：PCM 母带峰值 BGM 为 -3.5 dBFS、整体偏轻（解码后 RMS 约 -17.6 dBFS）；SFX 母带峰值 -3.2 ~ -4.5 dBFS。因 MP3 编码存在约 ±0.8dB 的峰值过冲，解码后实测峰值约 -3.0 ~ -4.0 dBFS。');
  lines.push('- **SFX 编码**：全部为 128kbps MP3；单声道音效左右声道内容一致。');
  lines.push('- **可复现**：见下方命令；生成仅依赖 `lamejs`，验证脚本另用 `mpg123-decoder`（devDependency），均安装在 `scripts/audio/node_modules`，不污染主工程。');
  lines.push('');
  lines.push('## 复现命令');
  lines.push('');
  lines.push('```bash');
  lines.push('cd scripts/audio');
  lines.push('npm install');
  lines.push('npm run generate          # 生成全部 BGM + SFX 并重写本文件');
  lines.push('npm run verify            # 用 mpg123 解码验证时长/峰值/削波/循环接缝');
  lines.push('node generate.cjs bgm_daily   # 可选：只重新生成某一个 key');
  lines.push('```');
  lines.push('');
  lines.push('## 与故事/场景的对应建议');
  lines.push('');
  lines.push('- `bgm_daily`：标题页、第一章清晨、便利店等轻松日常段落。');
  lines.push('- `bgm_warm`：第二章厨房煮姜茶、照顾她的温暖段落。');
  lines.push('- `bgm_tender`：第四章沙发陪伴、揉肚子、聊天等温柔段落。');
  lines.push('- `bgm_rain`：雨天场景、阳台听雨、情绪安静的夜晚。');
  lines.push('- `bgm_ending`：所有结局页（4 个结局通用），释然温暖。');
  lines.push('- `sfx_phone` 消息提示 / `sfx_click` 按钮点击 / `sfx_page` 推进翻页 / `sfx_heart` 选择加分或心动瞬间 / `sfx_door` 开关门 / `sfx_kettle` 烧水倒水 / `sfx_rain` 雨声环境。');
  lines.push('');
  fs.writeFileSync(path.join(DOCS_DIR, 'audio-status.md'), lines.join('\n'), 'utf8');
  console.log('wrote docs/audio-status.md');
}

main();
