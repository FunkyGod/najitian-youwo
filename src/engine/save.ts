/**
 * localStorage 存档读写：键 bgtcg_save_v1，带版本号与完整容错。
 * 存储不可用（隐私模式 / Node 环境）时静默降级，不抛错。
 */

export const SAVE_KEY = 'bgtcg_save_v1';
export const SAVE_VERSION = 1;

export interface SaveData {
  version: number;
  nodeId: string;
  care: number;
  trust: number;
  flags: string[];
  unlockedEndings: string[];
  ts: number;
}

/** 最小存储接口，方便单测注入内存实现 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && item.length > 0 && !out.includes(item)) out.push(item);
  }
  return out;
}

/** 清洗任意 unknown 为合法存档；非法返回 null */
export function sanitizeSave(input: unknown): SaveData | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const o = input as Record<string, unknown>;
  if (o.version !== SAVE_VERSION) return null;
  if (typeof o.nodeId !== 'string' || o.nodeId.length === 0) return null;
  if (!isFiniteNumber(o.care) || !isFiniteNumber(o.trust)) return null;
  return {
    version: SAVE_VERSION,
    nodeId: o.nodeId,
    care: o.care,
    trust: o.trust,
    flags: stringArray(o.flags),
    unlockedEndings: stringArray(o.unlockedEndings),
    ts: isFiniteNumber(o.ts) ? o.ts : 0,
  };
}

/** 解析 JSON 字符串为存档；损坏 / 版本不符返回 null */
export function parseSave(raw: string | null | undefined): SaveData | null {
  if (typeof raw !== 'string' || raw.length === 0) return null;
  try {
    return sanitizeSave(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

/** 读取存档（任何异常都返回 null） */
export function loadSave(storage: StorageLike | null = defaultStorage()): SaveData | null {
  if (!storage) return null;
  try {
    return parseSave(storage.getItem(SAVE_KEY));
  } catch {
    return null;
  }
}

/** 写入存档；成功返回 true，失败（如配额已满）返回 false */
export function writeSave(data: SaveData, storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** 删除存档 */
export function clearSave(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    /* 静默降级 */
  }
}

/** 内存存储（测试 / 无 localStorage 环境的降级实现） */
export function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string): string | null {
      return map.has(key) ? (map.get(key) as string) : null;
    },
    setItem(key: string, value: string): void {
      map.set(key, String(value));
    },
    removeItem(key: string): void {
      map.delete(key);
    },
  };
}
