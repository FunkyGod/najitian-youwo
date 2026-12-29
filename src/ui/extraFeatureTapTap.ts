// 仅 TapTap 开发者平台 H5 构建使用：玩家主动点击的可选激励视频每日暖心贴士。
import { TAPTAP_ADS_ENABLED, showRewardedAd } from './taptapAd';

export const TITLE_EXTRA_ENABLED = TAPTAP_ADS_ENABLED;

export interface TitleExtraInfo {
  label: string;
  note?: string;
}

const DAILY_TIP_KEY = 'najitian_taptap_daily_tip_v1';
const DAILY_TIPS = [
  '提前把暖宝宝放进被窝里烘热，再递给她，比临时去买更贴心。',
  '她不想说话的时候，安静陪着就好，不必急着讲道理。',
  '煮一杯温热的红糖姜茶，记得先尝一口温度再递过去。',
  '把家务悄悄做掉一些，让她今天可以名正言顺地多躺一会儿。',
  '陪她看一部喜欢的电影，或者只是听着雨声发会儿呆。',
  '记得问她今天感觉怎么样，但别把关心变成审问。',
  '照顾好自己也很重要，你稳住了，她才更安心。',
];

interface DailyTipRecord {
  date: string;
  index: number;
}

function localDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function dayOfYear(now = new Date()): number {
  const start = new Date(now.getFullYear(), 0, 0);
  return Math.floor((now.getTime() - start.getTime()) / 86400000);
}

function readRecord(): DailyTipRecord | null {
  try {
    const raw = window.localStorage.getItem(DAILY_TIP_KEY);
    if (!raw) return null;
    const rec = JSON.parse(raw) as Partial<DailyTipRecord>;
    if (typeof rec.date === 'string' && typeof rec.index === 'number') {
      return { date: rec.date, index: rec.index };
    }
  } catch {
    /* localStorage 不可用时按未领取处理 */
  }
  return null;
}

function getDailyTipInfo(now = new Date()): { claimed: boolean; tip?: string } {
  const rec = readRecord();
  if (rec && rec.date === localDateKey(now)) {
    const tip = DAILY_TIPS[((rec.index % DAILY_TIPS.length) + DAILY_TIPS.length) % DAILY_TIPS.length];
    return { claimed: true, tip };
  }
  return { claimed: false };
}

function claimDailyTip(now = new Date()): string {
  const index = dayOfYear(now) % DAILY_TIPS.length;
  try {
    window.localStorage.setItem(
      DAILY_TIP_KEY,
      JSON.stringify({ date: localDateKey(now), index } satisfies DailyTipRecord),
    );
  } catch {
    /* 仅影响“今日已领取”的持久化，不影响本次奖励展示 */
  }
  return DAILY_TIPS[index];
}

export function getTitleExtraInfo(): TitleExtraInfo | null {
  if (!TITLE_EXTRA_ENABLED) return null;
  const state = getDailyTipInfo();
  if (state.claimed && state.tip) {
    return {
      label: '今日暖心贴士已领取',
      note: `今日暖心贴士：${state.tip}`,
    };
  }
  return { label: '看视频 · 领今日暖心贴士（可选）' };
}

export async function activateTitleExtra(): Promise<{ message: string; changed: boolean }> {
  if (!TITLE_EXTRA_ENABLED) return { message: '', changed: false };
  if (getDailyTipInfo().claimed) {
    return { message: '今日暖心贴士已领取，明天再来看看吧', changed: false };
  }
  const outcome = await showRewardedAd();
  if (outcome === 'rewarded') {
    claimDailyTip();
    return { message: '已领取今日暖心贴士', changed: true };
  }
  if (outcome === 'cancelled') {
    return { message: '未完整观看，本次未领取奖励，仍可正常游玩', changed: false };
  }
  return { message: '当前暂无可播放的激励视频，不影响正常游玩', changed: false };
}
