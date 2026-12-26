'use strict';
const fs = require('fs');

function loadLame() {
  const p = require.resolve('lamejs/lame.all.js');
  const code = fs.readFileSync(p, 'utf8');
  const mod = { exports: {} };
  // lame.all.js 是浏览器脚本，用 Function 包一层并导出 lamejs 对象
  const fn = new Function('module', 'exports', code + '\nmodule.exports = lamejs;');
  fn(mod, mod.exports);
  return mod.exports;
}

let _lame = null;
function getLame() {
  if (!_lame) _lame = loadLame();
  return _lame;
}

function toInt16(f32) {
  const out = new Int16Array(f32.length);
  for (let i = 0; i < f32.length; i++) {
    let s = f32[i];
    if (s > 1) s = 1;
    else if (s < -1) s = -1;
    out[i] = s < 0 ? Math.round(s * 32768) : Math.round(s * 32767);
  }
  return out;
}

/**
 * 编码 MP3。L/R 为 Float32Array（等长，-1..1）。
 * mono=true 时输出单声道。
 */
function encodeMp3(L, R, opts = {}) {
  const sampleRate = opts.sampleRate ?? 44100;
  const kbps = opts.kbps ?? 128;
  const mono = !!opts.mono;
  const lamejs = getLame();
  const channels = mono ? 1 : 2;
  const enc = new lamejs.Mp3Encoder(channels, sampleRate, kbps);
  const li = toInt16(L);
  const ri = mono ? li : toInt16(R);
  const chunks = [];
  const block = 1152;
  for (let i = 0; i < li.length; i += block) {
    const lchunk = li.subarray(i, Math.min(i + block, li.length));
    const rchunk = ri.subarray(i, Math.min(i + block, ri.length));
    const buf = mono ? enc.encodeBuffer(lchunk) : enc.encodeBuffer(lchunk, rchunk);
    if (buf.length > 0) chunks.push(Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength));
  }
  const end = enc.flush();
  if (end.length > 0) chunks.push(Buffer.from(end.buffer, end.byteOffset, end.byteLength));
  return Buffer.concat(chunks);
}

module.exports = { encodeMp3, toInt16, getLame };
