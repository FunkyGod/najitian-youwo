'use strict';
/**
 * 轻量离线音频合成器（纯 JS，无外部依赖）
 * 用于《那几天，有我》BGM / SFX 生成。
 * 采样率 44.1kHz，Float32 立体声缓冲。
 */

const SR = 44100;
const TAU = Math.PI * 2;

/* ---------------- 基础工具 ---------------- */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function noteToMidi(s) {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(s);
  if (!m) throw new Error('bad note name: ' + s);
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1].toUpperCase()];
  const semi = base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 12 * (parseInt(m[3], 10) + 1) + semi;
}

function n(name) {
  return noteToMidi(name);
}

function clamp(x, a, b) {
  return x < a ? a : x > b ? b : x;
}

function dbToLin(db) {
  return Math.pow(10, db / 20);
}

class StereoBuf {
  constructor(numSamples) {
    this.n = numSamples;
    this.L = new Float32Array(numSamples);
    this.R = new Float32Array(numSamples);
  }

  /** 加入单声道音符，pan -1..1 */
  addMono(startSample, mono, gain = 1, pan = 0) {
    const gl = (pan <= 0 ? 1 : 1 - pan) * gain;
    const gr = (pan >= 0 ? 1 : 1 + pan) * gain;
    const s = Math.round(startSample);
    const n = this.n;
    for (let i = 0; i < mono.length; i++) {
      const idx = s + i;
      if (idx >= 0 && idx < n) {
        const v = mono[i];
        this.L[idx] += v * gl;
        this.R[idx] += v * gr;
      }
    }
  }

  /** 加入立体声信号 */
  addStereo(startSample, l, r, gain = 1) {
    const s = Math.round(startSample);
    const n = this.n;
    for (let i = 0; i < l.length; i++) {
      const idx = s + i;
      if (idx >= 0 && idx < n) {
        this.L[idx] += l[i] * gain;
        this.R[idx] += r[i] * gain;
      }
    }
  }
}

/* ---------------- 乐器 ---------------- */

/**
 * 柔和钢琴 / 毡琴：加法合成，带非谐性、每个泛音独立衰减、击弦噪声。
 */
function synthPiano(midi, durSec, opts = {}) {
  const vel = opts.vel ?? 0.5;
  const bright = opts.bright ?? 0.5;
  const releaseTau = opts.release ?? 0.4;
  const f = midiToFreq(midi);
  const total = durSec + releaseTau * 3.2;
  const n = Math.max(1, Math.floor(total * SR));
  const out = new Float32Array(n);

  const baseTau = clamp(2.5 * Math.pow(261.63 / f, 0.55), 0.5, 3.0);
  const amps = [1, 0.42, 0.2, 0.1, 0.055, 0.03, 0.016];
  const B = 0.00035;
  const bf = 0.32 + 0.9 * bright;
  const parts = [];
  let sumAmp = 0;
  for (let k = 1; k <= 7; k++) {
    const fk = f * k * Math.sqrt(1 + B * k * k);
    if (fk > 15000) break;
    const amp = amps[k - 1] * (k === 1 ? 1 : bf);
    const tau = baseTau / (1 + 0.42 * (k - 1));
    parts.push({ w: (TAU * fk) / SR, amp, tau });
    sumAmp += amp;
  }

  for (let p = 0; p < parts.length; p++) {
    const pt = parts[p];
    const sdec = Math.exp(-1 / (pt.tau * SR));
    const cw = Math.cos(pt.w);
    const sw = Math.sin(pt.w);
    let sn = 0;
    let cs = 1;
    let e = 1;
    const a = pt.amp;
    for (let i = 0; i < n; i++) {
      out[i] += a * e * sn;
      const sn2 = sn * cw + cs * sw;
      cs = cs * cw - sn * sw;
      sn = sn2;
      e *= sdec;
    }
  }
  const inv = 1 / sumAmp;
  const attN = Math.max(1, Math.floor((opts.attack ?? 0.005) * SR));
  const relStart = Math.floor(durSec * SR);
  const relDecay = Math.exp(-1 / (releaseTau * SR));
  let relEnv = 1;
  for (let i = 0; i < n; i++) {
    let env = inv;
    if (i < attN) {
      const u = i / attN;
      env *= u * u * (3 - 2 * u);
    }
    if (i > relStart) {
      relEnv *= relDecay;
      env *= relEnv;
    }
    out[i] *= env;
  }

  // 轻击弦噪声（增加一点真实感，非常轻）
  const hammer = opts.hammer ?? 0.025;
  if (hammer > 0) {
    const rnd = mulberry32(Math.floor(f * 31) + 7);
    const hn = Math.min(n, Math.floor(0.012 * SR));
    let lp = 0;
    const a = 0.35;
    for (let i = 0; i < hn; i++) {
      const x = rnd() * 2 - 1;
      lp += a * (x - lp);
      const t = i / SR;
      out[i] += lp * hammer * vel * Math.exp(-t / 0.003) * (1 - i / hn);
    }
  }

  // 尾部淡出，避免截断爆音
  const fadeN = Math.min(n, Math.floor(0.025 * SR));
  for (let i = 0; i < fadeN; i++) out[n - 1 - i] *= i / fadeN;

  const gain = 0.55 * vel;
  for (let i = 0; i < n; i++) out[i] *= gain;
  return out;
}

/**
 * 八音盒 / 钟琴：清亮但不刺耳。
 */
function synthGlock(midi, durSec, opts = {}) {
  const vel = opts.vel ?? 0.5;
  const f = midiToFreq(midi);
  const tau1 = clamp(1.25 * Math.pow(523.25 / f, 0.45), 0.35, 1.6);
  const releaseTau = opts.release ?? 0.35;
  const total = durSec + releaseTau * 3.0;
  const n = Math.max(1, Math.floor(total * SR));
  const out = new Float32Array(n);

  const ratios = [1, 2.756, 5.404, 8.933];
  const amps = [1, 0.26, 0.085, 0.03];
  const taus = [tau1, tau1 / 2.6, tau1 / 5.2, tau1 / 8.5];
  let sumAmp = 0;
  for (let k = 0; k < ratios.length; k++) {
    const fk = f * ratios[k];
    if (fk > 14000) break;
    const amp = amps[k];
    const w = (TAU * fk) / SR;
    const sdec = Math.exp(-1 / (taus[k] * SR));
    const cw = Math.cos(w);
    const sw = Math.sin(w);
    let sn = 0;
    let cs = 1;
    let e = 1;
    for (let i = 0; i < n; i++) {
      out[i] += amp * e * sn;
      const sn2 = sn * cw + cs * sw;
      cs = cs * cw - sn * sw;
      sn = sn2;
      e *= sdec;
    }
    sumAmp += amp;
  }
  const inv = 1 / sumAmp;
  const attN = Math.max(1, Math.floor(0.002 * SR));
  const relStart = Math.floor(durSec * SR);
  const relDecay = Math.exp(-1 / (releaseTau * SR));
  let relEnv = 1;
  for (let i = 0; i < n; i++) {
    let env = inv;
    if (i < attN) env *= i / attN;
    if (i > relStart) {
      relEnv *= relDecay;
      env *= relEnv;
    }
    out[i] *= env;
  }
  const fadeN = Math.min(n, Math.floor(0.02 * SR));
  for (let i = 0; i < fadeN; i++) out[n - 1 - i] *= i / fadeN;

  const gain = 0.42 * vel;
  for (let i = 0; i < n; i++) out[i] *= gain;
  return out;
}

/**
 * 尼龙吉他拨弦（Karplus-Strong，带分数延迟调音）。
 */
function synthPluck(midi, durSec, opts = {}) {
  const vel = opts.vel ?? 0.5;
  const f = midiToFreq(midi);
  const tau = opts.tau ?? 1.35;
  const total = Math.min(durSec + 0.5, tau * 4.2);
  const n = Math.max(1, Math.floor(total * SR));
  const out = new Float32Array(n);

  const L = SR / f - 0.5; // 平均滤波额外引入 0.5 采样延迟
  const size = Math.ceil(L) + 12;
  const buf = new Float32Array(size);
  const rnd = mulberry32(Math.floor(f * 137) + 99);
  const lpA = opts.lp ?? 0.16;
  let lp = 0;
  for (let i = 0; i < size; i++) {
    lp += lpA * (rnd() * 2 - 1 - lp);
    buf[i] = lp;
  }
  let mean = 0;
  for (let i = 0; i < size; i++) mean += buf[i];
  mean /= size;
  for (let i = 0; i < size; i++) buf[i] -= mean;

  const decay = Math.exp(-1 / (f * tau));
  let write = 0;
  let yPrev = 0;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    let rp = write - L;
    while (rp < 0) rp += size;
    while (rp >= size) rp -= size;
    const i0 = Math.floor(rp);
    const fr = rp - i0;
    const a = buf[i0 % size];
    const b = buf[(i0 + 1) % size];
    const y = a * (1 - fr) + b * fr;
    out[i] = y;
    if (Math.abs(y) > peak) peak = Math.abs(y);
    buf[write] = (y + yPrev) * 0.5 * decay;
    yPrev = y;
    write++;
    if (write >= size) write = 0;
  }
  // 轻微琴体低通
  let z = 0;
  const bodyA = 0.55;
  for (let i = 0; i < n; i++) {
    z += bodyA * (out[i] - z);
    out[i] = z;
  }
  const fadeN = Math.min(n, Math.floor(0.03 * SR));
  for (let i = 0; i < fadeN; i++) out[n - 1 - i] *= i / fadeN;
  const norm = peak > 1e-6 ? 1 / peak : 1;
  const gain = 0.55 * vel;
  for (let i = 0; i < n; i++) out[i] *= norm * gain;
  return out;
}

/**
 * 温暖弦乐铺底（立体声，返回 {L, R}）。
 */
function synthPad(midi, durSec, opts = {}) {
  const vel = opts.vel ?? 0.5;
  const f = midiToFreq(midi);
  const attack = opts.attack ?? 0.9;
  const release = opts.release ?? 1.4;
  const cutoff = opts.cutoff ?? 1050;
  const total = durSec + release;
  const n = Math.max(1, Math.floor(total * SR));
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const K = 8;
  const detunesL = [-7, 2];
  const detunesR = [-3, 6];
  let sumAmp = 0;
  const parts = [];
  for (let k = 1; k <= K; k++) {
    const fk = f * k;
    if (fk > 7000) break;
    const amp = Math.pow(k, -1.85) / (1 + Math.pow((fk / cutoff) ** 2, 1.1));
    if (amp < 1e-4) continue;
    parts.push({ fk, amp });
    sumAmp += amp * 2;
  }
  if (!sumAmp) return { L, R };
  const inv = 1 / sumAmp;

  for (let p = 0; p < parts.length; p++) {
    const { fk, amp } = parts[p];
    // L
    for (let d = 0; d < detunesL.length; d++) {
      const w = (TAU * fk * Math.pow(2, detunesL[d] / 1200)) / SR;
      const cw = Math.cos(w);
      const sw = Math.sin(w);
      let sn = 0;
      let cs = 1;
      const ph = d * 1.3 + p * 0.7;
      const s0 = Math.sin(ph);
      const c0 = Math.cos(ph);
      sn = s0;
      cs = c0;
      for (let i = 0; i < n; i++) {
        L[i] += amp * sn;
        const sn2 = sn * cw + cs * sw;
        cs = cs * cw - sn * sw;
        sn = sn2;
      }
    }
    // R
    for (let d = 0; d < detunesR.length; d++) {
      const w = (TAU * fk * Math.pow(2, detunesR[d] / 1200)) / SR;
      const cw = Math.cos(w);
      const sw = Math.sin(w);
      let sn = Math.sin(p * 0.9 + d * 1.7);
      let cs = Math.cos(p * 0.9 + d * 1.7);
      for (let i = 0; i < n; i++) {
        R[i] += amp * sn;
        const sn2 = sn * cw + cs * sw;
        cs = cs * cw - sn * sw;
        sn = sn2;
      }
    }
  }

  const attN = Math.max(1, Math.floor(attack * SR));
  const relStart = Math.floor(durSec * SR);
  const relN = Math.max(1, Math.floor(release * SR));
  const gain = 0.42 * vel * inv;
  for (let i = 0; i < n; i++) {
    let env = 1;
    if (i < attN) {
      const u = i / attN;
      env = u * u * (3 - 2 * u);
    }
    if (i > relStart) {
      const u = clamp((i - relStart) / relN, 0, 1);
      env *= 0.5 * (1 + Math.cos(Math.PI * u));
    }
    // 缓慢呼吸感
    const lfo = 0.88 + 0.12 * Math.sin((TAU * 0.11 * i) / SR + midi * 0.3);
    const g = gain * env * lfo;
    L[i] *= g;
    R[i] *= g;
  }
  return { L, R };
}

/**
 * 大提琴 / 独奏弦乐（单声道，带揉弦）。
 */
function synthCello(midi, durSec, opts = {}) {
  const vel = opts.vel ?? 0.5;
  const f = midiToFreq(midi);
  const attack = opts.attack ?? 0.35;
  const release = opts.release ?? 0.55;
  const cutoff = opts.cutoff ?? 1500;
  const total = durSec + release;
  const n = Math.max(1, Math.floor(total * SR));
  const out = new Float32Array(n);
  const K = 14;
  let sumAmp = 0;
  const parts = [];
  for (let k = 1; k <= K; k++) {
    const fk = f * k;
    if (fk > 6000) break;
    const amp = Math.pow(k, -1.35) / (1 + (fk / cutoff) ** 2);
    parts.push({ k, amp });
    sumAmp += amp;
  }
  const inv = 1 / sumAmp;
  const vibPhase0 = (midi * 1.7) % TAU;
  for (let p = 0; p < parts.length; p++) {
    const { k, amp } = parts[p];
    let phase = 0;
    const wBase = (TAU * f * k) / SR;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const vib = 1 + 0.0028 * k * Math.sin(TAU * 5.1 * t + vibPhase0);
      phase += wBase * vib;
      out[i] += amp * Math.sin(phase);
    }
  }
  const attN = Math.max(1, Math.floor(attack * SR));
  const relStart = Math.floor(durSec * SR);
  const relN = Math.max(1, Math.floor(release * SR));
  const gain = 0.4 * vel * inv;
  for (let i = 0; i < n; i++) {
    let env = 1;
    if (i < attN) {
      const u = i / attN;
      env = u * u * (3 - 2 * u);
    }
    if (i > relStart) {
      const u = clamp((i - relStart) / relN, 0, 1);
      env *= 0.5 * (1 + Math.cos(Math.PI * u));
    }
    out[i] *= env * gain;
  }
  return out;
}

/**
 * 柔和贝斯（正弦 + 少量泛音）。
 */
function synthBass(midi, durSec, opts = {}) {
  const vel = opts.vel ?? 0.5;
  const f = midiToFreq(midi);
  const releaseTau = opts.release ?? 0.18;
  const total = durSec + releaseTau * 3;
  const n = Math.max(1, Math.floor(total * SR));
  const out = new Float32Array(n);
  const w = (TAU * f) / SR;
  const w2 = w * 2;
  const w3 = w * 3;
  const tau = opts.tau ?? 1.6;
  const sdec = Math.exp(-1 / (tau * SR));
  let e = 1;
  const attN = Math.max(1, Math.floor(0.012 * SR));
  const relStart = Math.floor(durSec * SR);
  const relDecay = Math.exp(-1 / (releaseTau * SR));
  let relEnv = 1;
  const gain = 0.55 * vel;
  for (let i = 0; i < n; i++) {
    let env = e;
    if (i < attN) env *= i / attN;
    if (i > relStart) {
      relEnv *= relDecay;
      env *= relEnv;
    }
    const s = Math.sin(w * i) + 0.28 * Math.sin(w2 * i) + 0.08 * Math.sin(w3 * i);
    out[i] = (s / 1.36) * env * gain;
    e *= sdec;
  }
  const fadeN = Math.min(n, Math.floor(0.02 * SR));
  for (let i = 0; i < fadeN; i++) out[n - 1 - i] *= i / fadeN;
  return out;
}

/**
 * 沙锤 / 轻噪声打击。
 */
function synthShaker(durSec, opts = {}) {
  const vel = opts.vel ?? 0.5;
  const n = Math.max(1, Math.floor(durSec * SR));
  const out = new Float32Array(n);
  const rnd = mulberry32(opts.seed ?? 4242);
  let prev = 0;
  let prev2 = 0;
  let lp = 0;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const x = rnd() * 2 - 1;
    // 简易带通：先低通去掉高频毛刺，再做一阶差分做高通
    lp += 0.35 * (x - lp);
    const hp = lp - prev;
    prev = lp;
    prev2 += 0.6 * (hp - prev2);
    const t = i / SR;
    const env = Math.min(1, t / 0.006) * Math.exp(-t / 0.035);
    out[i] = prev2 * env;
    if (Math.abs(out[i]) > peak) peak = Math.abs(out[i]);
  }
  const norm = peak > 1e-6 ? 1 / peak : 1;
  const gain = 0.35 * vel;
  for (let i = 0; i < n; i++) out[i] *= norm * gain;
  return out;
}

/**
 * 轻底鼓 / 心跳感（用于温暖节奏，很轻）。
 */
function synthSoftKick(opts = {}) {
  const vel = opts.vel ?? 0.4;
  const f0 = opts.freq ?? 56;
  const tau = opts.tau ?? 0.12;
  const n = Math.floor(0.5 * SR);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = f0 * (1 + 0.6 * Math.exp(-t / 0.025));
    phase += (TAU * f) / SR;
    const env = Math.min(1, t / 0.004) * Math.exp(-t / tau);
    out[i] = Math.sin(phase) * env * 0.5 * vel;
  }
  const fadeN = Math.min(n, Math.floor(0.02 * SR));
  for (let i = 0; i < fadeN; i++) out[n - 1 - i] *= i / fadeN;
  return out;
}

/* ---------------- 混响（Freeverb 风格） ---------------- */

function reverbChannel(input, combTunings, allpassTunings, feedback, damp) {
  const n = input.length;
  const out = new Float32Array(n);
  const combs = combTunings.map((size) => ({
    buf: new Float32Array(size),
    idx: 0,
    size,
    filter: 0,
  }));
  const allpasses = allpassTunings.map((size) => ({
    buf: new Float32Array(size),
    idx: 0,
    size,
  }));
  const damp1 = damp;
  const damp2 = 1 - damp;
  for (let i = 0; i < n; i++) {
    const x = input[i];
    let acc = 0;
    for (let c = 0; c < combs.length; c++) {
      const cb = combs[c];
      const y = cb.buf[cb.idx];
      cb.filter = y * damp2 + cb.filter * damp1;
      cb.buf[cb.idx] = x + cb.filter * feedback;
      cb.idx++;
      if (cb.idx >= cb.size) cb.idx = 0;
      acc += y;
    }
    let s = acc;
    for (let a = 0; a < allpasses.length; a++) {
      const ap = allpasses[a];
      const bufout = ap.buf[ap.idx];
      const o = -s + bufout;
      ap.buf[ap.idx] = s + bufout * 0.5;
      ap.idx++;
      if (ap.idx >= ap.size) ap.idx = 0;
      s = o;
    }
    out[i] = s;
  }
  return out;
}

function rms(arr, len) {
  const N = len ?? arr.length;
  let s = 0;
  for (let i = 0; i < N; i++) s += arr[i] * arr[i];
  return Math.sqrt(s / Math.max(1, N));
}

function peakOf(arr) {
  let p = 0;
  for (let i = 0; i < arr.length; i++) {
    const a = Math.abs(arr[i]);
    if (a > p) p = a;
  }
  return p;
}

/**
 * 对立体声缓冲做混响并叠加。wetLevel 为湿声 RMS / 干声 RMS 的比例。
 * 返回新的 { L, R }（长度不变）。
 */
function applyReverb(L, R, opts = {}) {
  const wetLevel = opts.wet ?? 0.3;
  const room = opts.room ?? 0.86;
  const damp = opts.damp ?? 0.3;
  const spread = 23;
  const baseCombs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const baseAllpass = [556, 441, 341, 225];
  const combsL = baseCombs;
  const combsR = baseCombs.map((x) => x + spread);
  const apL = baseAllpass;
  const apR = baseAllpass.map((x) => x + spread);

  const wetL = reverbChannel(L, combsL, apL, room, damp);
  const wetR = reverbChannel(R, combsR, apR, room, damp);
  const dryRms = Math.sqrt((rms(L) ** 2 + rms(R) ** 2) / 2);
  const wetRms = Math.sqrt((rms(wetL) ** 2 + rms(wetR) ** 2) / 2);
  if (wetRms < 1e-9 || dryRms < 1e-9) return { L, R };
  const scale = (dryRms / wetRms) * wetLevel;
  const outL = new Float32Array(L.length);
  const outR = new Float32Array(R.length);
  for (let i = 0; i < L.length; i++) {
    outL[i] = L[i] + wetL[i] * scale;
    outR[i] = R[i] + wetR[i] * scale;
  }
  return { L: outL, R: outR };
}

/* ---------------- 母带处理 ---------------- */

function highpass(L, R, cutoff = 28) {
  const a = Math.exp((-TAU * cutoff) / SR);
  for (const ch of [L, R]) {
    let y = 0;
    for (let i = 0; i < ch.length; i++) {
      y = a * (y + ch[i] - (ch[i - 1] ?? 0));
      ch[i] = y;
    }
  }
}

/**
 * 归一化到目标峰值（dBFS），可选淡入淡出。
 */
function master(L, R, opts = {}) {
  const peakDb = opts.peakDb ?? -3;
  const fadeIn = opts.fadeIn ?? 0;
  const fadeOut = opts.fadeOut ?? 0;
  const n = L.length;
  if (fadeIn > 0) {
    const fn = Math.min(n, Math.floor(fadeIn * SR));
    for (let i = 0; i < fn; i++) {
      const g = i / fn;
      L[i] *= g;
      R[i] *= g;
    }
  }
  if (fadeOut > 0) {
    const fn = Math.min(n, Math.floor(fadeOut * SR));
    for (let i = 0; i < fn; i++) {
      const g = i / fn;
      L[n - 1 - i] *= g;
      R[n - 1 - i] *= g;
    }
  }
  const p = Math.max(peakOf(L), peakOf(R));
  const target = dbToLin(peakDb);
  const scale = p > 1e-9 ? target / p : 1;
  for (let i = 0; i < n; i++) {
    L[i] *= scale;
    R[i] *= scale;
  }
  // 轻微软限幅保护
  for (const ch of [L, R]) {
    for (let i = 0; i < n; i++) {
      const x = ch[i];
      if (x > 0.95 || x < -0.95) {
        ch[i] = Math.tanh(x / 0.95) * 0.95;
      }
    }
  }
  return { peak: Math.max(peakOf(L), peakOf(R)) };
}

module.exports = {
  SR,
  TAU,
  mulberry32,
  midiToFreq,
  noteToMidi,
  n,
  clamp,
  dbToLin,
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
};
