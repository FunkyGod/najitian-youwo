// 本地图片资源加载与缓存（图片全部在包内，无网络请求）
const cache = new Map();
let changeHandler = () => {};

export function onAssetChange(fn) {
  changeHandler = fn;
}

export function assetUrl(kind, key) {
  const ext = kind === 'char' ? 'png' : 'jpg';
  return `assets/${kind}/${key}.${ext}`;
}

export function getImage(src) {
  const entry = cache.get(src);
  if (!entry) return null;
  return entry.loaded ? entry.img : null;
}

export function ensureImage(src) {
  let entry = cache.get(src);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false, failed: false, promise: null };
    entry.promise = new Promise((resolve) => {
      img.onload = () => {
        entry.loaded = true;
        changeHandler();
        resolve(img);
      };
      img.onerror = () => {
        entry.failed = true;
        changeHandler();
        resolve(null);
      };
    });
    cache.set(src, entry);
    img.src = src;
  }
  return entry.promise;
}

export function preloadImage(src) {
  return ensureImage(src).then((img) => !!img);
}
