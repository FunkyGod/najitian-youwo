// 默认/其它平台占位实现：不启用 TapTap 激励视频小福利，也不引入任何广告代码或文案。
export const TITLE_EXTRA_ENABLED = false;

export interface TitleExtraInfo {
  label: string;
  note?: string;
}

export function getTitleExtraInfo(): TitleExtraInfo | null {
  return null;
}

export async function activateTitleExtra(): Promise<{ message: string; changed: boolean }> {
  return { message: '', changed: false };
}
