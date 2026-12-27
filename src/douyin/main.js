// 抖音小站互动内容入口：管理画布、安全区、生命周期、Feed/详情双场景切换与首屏 Ready。
import { createFeed } from './scenes/feed.js';
import { resolveSafeRegions } from './safe-layout.js';
import { pointerToCanvasUV } from './pointer-coordinates.js';
import { assetUrl, onAssetChange, preloadImage } from './game/assets.js';
import { AudioManager } from './game/audio.js';
import { setFontFamilies, drawFittedText } from './game/render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new AudioManager();
const ready = dy.deferFeedReady();
const sharedState = {};

let snapshot = null;
let safeAreaSub = null;
let wanted = 'feed';
let activeName = '';
let active = null;
let feed = null;
let detail = null;
let detailLoading = false;
let paused = true;
let frameId = null;
let dirty = true;
let view = { w: 390, h: 844, dpr: 1, regions: null };
let titleLoaded = false;
let readyCalled = false;
let last = performance.now();
let disposed = false;

onAssetChange(() => invalidate());

function invalidate() {
  dirty = true;
}

function layout() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const viewport = { left: 0, top: 0, right: w, bottom: h };
  const regions = resolveSafeRegions(viewport, snapshot, wanted === 'detail' ? 'detail' : 'feed');
  view = { w, h, dpr, regions };
  dirty = true;
}

function drawCurrent(now) {
  const { w, h, dpr, regions } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (active && activeName === wanted) {
    active.draw(ctx, view, now);
    return;
  }
  // 详情分包加载中：暖色底 + 提示，不黑屏
  ctx.fillStyle = '#E9DCCB';
  ctx.fillRect(0, 0, w, h);
  const band = regions.safe;
  drawFittedText(ctx, '正在翻开故事…', (band.left + band.right) / 2, (band.top + band.bottom) / 2, Math.max(120, band.right - band.left - 40), 60, {
    fontSize: 16, minFontSize: 12, fontWeight: '600', color: '#5C3A2C', maxLines: 2,
  });
}

function unmountActive() {
  if (active && active.unmount) active.unmount();
  active = null;
  activeName = '';
}

function mountFeed() {
  if (activeName === 'feed' && active === feed) return;
  unmountActive();
  if (!feed) feed = createFeed(sharedState, {
    audio,
    invalidate,
    onEnterDetail: requestDetail,
  });
  active = feed;
  activeName = 'feed';
  feed.mount();
  invalidate();
}

function mountDetail() {
  if (!detail) return;
  if (activeName === 'detail' && active === detail) return;
  unmountActive();
  active = detail;
  activeName = 'detail';
  detail.mount();
  audio.unlock();
  invalidate();
}

function requestDetail() {
  if (typeof dy === 'undefined' || typeof dy.enterDetail !== 'function') return Promise.resolve();
  try {
    const res = dy.enterDetail();
    if (res && typeof res.catch === 'function') return res;
  } catch (e) {
    /* ignore */
  }
  return Promise.resolve();
}

function loadDetail() {
  if (detail || detailLoading) return;
  detailLoading = true;
  import('./scenes/detail.js')
    .then((module) => {
      detail = module.createDetail({ audio, invalidate });
      if (wanted === 'detail') mountDetail();
      dirty = true;
    })
    .catch((error) => {
      console.warn('[story] 详情加载失败', error);
    })
    .finally(() => {
      detailLoading = false;
    });
}

function syncScene() {
  if (wanted === 'feed') {
    mountFeed();
    return;
  }
  if (detail) {
    mountDetail();
    return;
  }
  unmountActive();
  loadDetail();
  invalidate();
}

function scheduleFrame() {
  if (!paused && frameId === null && !disposed) {
    frameId = requestAnimationFrame(frame);
  }
}

function frame(now) {
  frameId = null;
  if (paused || disposed) return;
  if (frameId === null && !paused) {
    // 保证循环继续
  }
  const animating = active && activeName === wanted && active.update ? active.update(now) : false;
  if (dirty || animating) {
    drawCurrent(now);
    dirty = false;
    if (!readyCalled && activeName === 'feed' && active === feed && (titleLoaded || now - bootAt > 900)) {
      readyCalled = true;
      try {
        ready();
      } catch (e) {
        /* ignore */
      }
      if (feed && feed.mount) feed.mount();
    }
  }
  scheduleFrame();
}

function loadFontFile(path, alias) {
  return Promise.resolve()
    .then(() => {
      if (typeof dy !== 'undefined' && typeof dy.loadFont === 'function') {
        return dy.loadFont(path);
      }
      return null;
    })
    .then((family) => {
      if (family) return family;
      if (typeof FontFace === 'function' && document.fonts) {
        return new FontFace(alias, `url(${path})`).load().then((face) => {
          document.fonts.add(face);
          return face.family;
        });
      }
      return null;
    })
    .catch((error) => {
      console.warn('[font] 加载失败', path, error);
      return null;
    });
}

function loadFonts() {
  Promise.all([
    loadFontFile('fonts/BodySubset.ttf', 'StoryBody'),
    loadFontFile('fonts/TitleSubset.ttf', 'StoryTitle'),
  ]).then(([body, title]) => {
    setFontFamilies(body || null, title || null);
    invalidate();
  });
}

// 安全区
safeAreaSub = dy.watchSafeArea((next) => {
  snapshot = next;
  layout();
});
if (typeof dy.refreshSafeArea === 'function') {
  try {
    const initial = dy.refreshSafeArea();
    if (initial) snapshot = initial;
  } catch (e) {
    /* ignore */
  }
}

// 生命周期（初始化会同步触发一次）
let bootAt = performance.now();
dy.onLifecycleChange((state) => {
  const wasPaused = paused;
  paused = !(state && state.visible);
  const next = (state && state.scene) || 'feed';
  const sceneChanged = next !== wanted;
  if (sceneChanged) wanted = next;
  if (paused) {
    if (active && active.cancel) active.cancel();
    audio.pause();
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
    return;
  }
  if (wasPaused) last = performance.now();
  if (sceneChanged || activeName !== wanted) {
    layout();
    syncScene();
  } else if (wasPaused) {
    audio.unlock();
    invalidate();
  }
  scheduleFrame();
});

// 输入：仅统一使用 click（独立单击），坐标通过标准 clientX/Y 与画布矩形换算
canvas.addEventListener('pointerdown', () => {
  audio.unlock();
}, { passive: true });
canvas.addEventListener('click', (event) => {
  if (paused || disposed) return;
  const uv = pointerToCanvasUV(event, canvas);
  if (!uv) return;
  const x = uv.x * view.w;
  const y = uv.y * view.h;
  audio.unlock();
  if (wanted === 'feed' && activeName === 'feed' && active === feed) {
    feed.tap(x, y, performance.now());
  } else if (wanted === 'detail' && activeName === 'detail' && active === detail) {
    detail.tap(x, y, performance.now());
  }
});

window.addEventListener('resize', () => {
  if (!safeAreaSub || !safeAreaSub.supportsChanges) {
    try {
      if (typeof dy.refreshSafeArea === 'function') snapshot = dy.refreshSafeArea();
    } catch (e) {
      /* ignore */
    }
  }
  layout();
});

// 预加载标题背景，让 Feed 首屏完整呈现
preloadImage(assetUrl('bg', 'bg_title')).then(() => {
  titleLoaded = true;
  invalidate();
});

function dispose() {
  if (disposed) return;
  disposed = true;
  if (frameId !== null) {
    cancelAnimationFrame(frameId);
    frameId = null;
  }
  paused = true;
  if (safeAreaSub && safeAreaSub.unsubscribe) safeAreaSub.unsubscribe();
  if (active && active.cancel) active.cancel();
  audio.stop();
}

window.addEventListener('pagehide', (event) => {
  if (event && event.persisted) return;
  dispose();
});

// 启动
layout();
drawCurrent(performance.now());
bootAt = performance.now();
scheduleFrame();
setTimeout(() => {
  loadFonts();
  if (wanted === 'feed' && !detail) {
    // 预加载详情分包
    loadDetail();
  }
}, 0);
