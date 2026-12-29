/**
 * TapTap 开发者平台 H5 激励视频广告封装（仅 TapTap 平台构建启用）。
 * 接入依据：
 * - `taptap-cli development docs ads`
 * - `taptap-cli development template ad-manager`（app 1217976 / 竖屏广告位 1065042）
 * 规则：只由玩家主动点击触发；仅 onClose 的 isEnded === true 发放奖励；
 * 加载/展示失败、取消、无 SDK 均平滑降级，不阻断主线游玩。
 */

declare const __TAPTAP_ADS__: boolean | undefined;

export const TAPTAP_ADS_ENABLED =
  typeof __TAPTAP_ADS__ !== 'undefined' && __TAPTAP_ADS__ === true;

export const AD_CONFIG = Object.freeze({
  appId: '1217976',
  spaceId: '1065042',
  orientation: 1,
});

export type RewardedAdOutcome = 'rewarded' | 'cancelled' | 'unavailable' | 'failed';

interface TapRewardedAd {
  load(): Promise<unknown>;
  show(): Promise<unknown>;
  onClose?(listener: (res: { isEnded?: boolean }) => void): void;
  onError?(listener: (err: unknown) => void): void;
}

interface TapRuntime {
  createRewardedVideoAd?: (opts: { adUnitId?: string; orientation?: string }) => TapRewardedAd;
}

function getTapRuntime(): TapRuntime | null {
  const tap = (window as unknown as { tap?: TapRuntime }).tap;
  return tap && typeof tap.createRewardedVideoAd === 'function' ? tap : null;
}

/** 与官方文档/template 保持一致：iOS errCode/errno 可能为字符串，统一转数字。 */
function adErrorCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const e = error as { errCode?: unknown; errno?: unknown };
  const raw = e.errCode !== undefined ? e.errCode : e.errno;
  if (raw === undefined || raw === null) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

let rewarded: TapRewardedAd | null = null;
let handlersInstalled = false;
let pending: { resolve: (outcome: RewardedAdOutcome) => void } | null = null;
let showing = false;

function settle(outcome: RewardedAdOutcome): void {
  const current = pending;
  pending = null;
  if (current) current.resolve(outcome);
}

function installHandlers(ad: TapRewardedAd): void {
  if (handlersInstalled) return;
  handlersInstalled = true;
  if (typeof ad.onClose === 'function') {
    ad.onClose((res) => {
      settle(res && res.isEnded === true ? 'rewarded' : 'cancelled');
    });
  }
  if (typeof ad.onError === 'function') {
    ad.onError((error) => {
      console.warn('[taptap-ad] 激励视频错误:', adErrorCode(error) ?? 'unknown', error);
      settle('failed');
    });
  }
}

function getAd(): TapRewardedAd | null {
  if (rewarded) return rewarded;
  const tap = getTapRuntime();
  if (!tap || typeof tap.createRewardedVideoAd !== 'function') return null;
  try {
    rewarded = tap.createRewardedVideoAd({
      adUnitId: AD_CONFIG.spaceId,
      orientation: 'portrait',
    });
    installHandlers(rewarded);
    return rewarded;
  } catch (error) {
    console.warn('[taptap-ad] 创建激励视频实例失败，已降级:', error);
    return null;
  }
}

/** 玩家主动点击后调用：加载并展示激励视频，返回是否完整观看。 */
export async function showRewardedAd(): Promise<RewardedAdOutcome> {
  if (!TAPTAP_ADS_ENABLED) return 'unavailable';
  if (showing) return 'failed';
  const ad = getAd();
  if (!ad) return 'unavailable';

  showing = true;
  try {
    try {
      await ad.load();
    } catch (error) {
      console.warn('[taptap-ad] 激励视频加载失败，已降级:', adErrorCode(error) ?? 'unknown');
      return 'failed';
    }
    return await new Promise<RewardedAdOutcome>((resolve) => {
      pending = { resolve };
      Promise.resolve()
        .then(() => ad.show())
        .catch((error) => {
          console.warn('[taptap-ad] 激励视频展示失败，已降级:', adErrorCode(error) ?? 'unknown');
          if (pending && pending.resolve === resolve) settle('failed');
        });
    });
  } finally {
    showing = false;
  }
}
