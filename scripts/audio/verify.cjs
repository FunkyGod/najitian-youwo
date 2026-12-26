'use strict';
/**
 * 用 mpg123-decoder (WASM) 解码生成的 MP3，验证文件可播放、时长、峰值/响度、
 * 削波、循环接缝与高频能量等指标。
 * 运行：node verify.cjs
 */
const fs = require('fs');
const path = require('path');
const { MPEGDecoder } = require('mpg123-decoder');

const OUT_DIR = path.resolve(__dirname, '../../public/assets/audio');

const FILES = [
  ['bgm_daily', true],
  ['bgm_warm', true],
  ['bgm_tender', true],
  ['bgm_rain', true],
  ['bgm_ending', true],
  ['sfx_phone', false],
  ['sfx_click', false],
  ['sfx_page', false],
  ['sfx_heart', false],
  ['sfx_door', false],
  ['sfx_kettle', false],
  ['sfx_rain', false],
];

function db(x) {
  return 20 * Math.log10(Math.max(x, 1e-9));
}

function analyzeChannel(x) {
  let peak = 0;
  let sum = 0;
  let dc = 0;
  let clip = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const a = Math.abs(v);
    if (a > peak) peak = a;
    if (a > 0.999) clip++;
    sum += v * v;
    dc += v;
  }
  return { peak, rms: Math.sqrt(sum / x.length), dc: dc / x.length, clip };
}

function highRatio(x, sr, fc = 8000) {
  // 一阶高通能量估计：x - lowpass(x)
  const k = 1 - Math.exp((-2 * Math.PI * fc) / sr);
  let lp = 0;
  let eHi = 0;
  let eAll = 0;
  for (let i = 0; i < x.length; i++) {
    lp += k * (x[i] - lp);
    const hi = x[i] - lp;
    eHi += hi * hi;
    eAll += x[i] * x[i];
  }
  return eHi / Math.max(eAll, 1e-12);
}

function seamCheck(x) {
  const n = x.length;
  // 典型相邻样本差（取中间 1s 的 RMS 差分）
  const mid = Math.floor(n / 2);
  let dSum = 0;
  const cnt = Math.min(sr_global, n - mid - 1);
  for (let i = 0; i < cnt; i++) {
    const d = x[mid + i] - x[mid + i - 1];
    dSum += d * d;
  }
  const typ = Math.sqrt(dSum / cnt);
  const jump = Math.abs(x[0] - x[n - 1]);
  // 首尾 40ms RMS
  const w = Math.floor(0.04 * sr_global);
  let a = 0;
  let b = 0;
  for (let i = 0; i < w; i++) {
    a += x[i] * x[i];
    b += x[n - 1 - i] * x[n - 1 - i];
  }
  return {
    jump,
    typ,
    ratio: jump / Math.max(typ, 1e-9),
    headRms: Math.sqrt(a / w),
    tailRms: Math.sqrt(b / w),
  };
}

let sr_global = 44100;

async function main() {
  const decoder = new MPEGDecoder();
  await decoder.ready;
  let failed = 0;
  for (const [key, isBgm] of FILES) {
    const file = path.join(OUT_DIR, key + '.mp3');
    if (!fs.existsSync(file)) {
      console.log(`MISSING ${key}.mp3`);
      failed++;
      continue;
    }
    const data = fs.readFileSync(file);
    const res = decoder.decode(new Uint8Array(data));
    const sr = res.sampleRate;
    sr_global = sr;
    const L = res.channelData[0];
    const R = res.channelData[1] || res.channelData[0];
    const n = res.samplesDecoded;
    const aL = analyzeChannel(L);
    const aR = analyzeChannel(R);
    const peak = Math.max(aL.peak, aR.peak);
    const rms = Math.sqrt((aL.rms ** 2 + aR.rms ** 2) / 2);
    const hi = highRatio(L, sr, 8000);
    let seamStr = '';
    let seamBad = false;
    if (isBgm) {
      const s = seamCheck(L);
      seamBad = s.ratio > 6;
      seamStr = ` seamJump/typ=${s.ratio.toFixed(2)} head=${db(s.headRms).toFixed(1)}dB tail=${db(s.tailRms).toFixed(1)}dB`;
    }
    const dur = n / sr;
    const ok =
      res.errors.length === 0 &&
      res.channelData.length >= 1 &&
      peak < 1.0 &&
      (aL.clip + aR.clip === 0) &&
      Math.abs(aL.dc) < 0.01 &&
      !seamBad;
    if (!ok) failed++;
    console.log(
      `${ok ? 'OK  ' : 'FAIL'} ${key}.mp3  dur=${dur.toFixed(2)}s ch=${res.channelData.length} sr=${sr} bytes=${(
        data.length / 1024
      ).toFixed(1)}KB peak=${db(peak).toFixed(2)}dB rms=${db(rms).toFixed(2)}dB dc=${aL.dc.toFixed(
        4
      )} clip=${aL.clip + aR.clip} hi8k=${(hi * 100).toFixed(2)}% err=${res.errors.length}${seamStr}`
    );
    if (res.errors.length) console.log('  errors:', res.errors.slice(0, 3));
    await decoder.reset();
  }
  decoder.free();
  console.log(failed ? `\n${failed} file(s) need attention` : '\nALL OK');
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
