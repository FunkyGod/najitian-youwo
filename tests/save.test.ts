import { describe, expect, it } from 'vitest';
import {
  SAVE_KEY,
  SAVE_VERSION,
  clearSave,
  createMemoryStorage,
  loadSave,
  parseSave,
  sanitizeSave,
  writeSave,
  type SaveData,
  type StorageLike,
} from '../src/engine/save';

function validSave(overrides: Partial<SaveData> = {}): SaveData {
  return {
    version: SAVE_VERSION,
    nodeId: 'ch1_01',
    care: 12,
    trust: 8,
    flags: ['stayed'],
    unlockedEndings: ['end_gentle'],
    ts: 1700000000000,
    ...overrides,
  };
}

describe('存档清洗 sanitizeSave', () => {
  it('合法存档原样通过', () => {
    expect(sanitizeSave(validSave())).toEqual(validSave());
  });

  it('版本号不符返回 null', () => {
    expect(sanitizeSave(validSave({ version: 2 }))).toBeNull();
    expect(sanitizeSave(validSave({ version: 0 }))).toBeNull();
  });

  it('非对象 / 数组 / null 返回 null', () => {
    expect(sanitizeSave(null)).toBeNull();
    expect(sanitizeSave(undefined)).toBeNull();
    expect(sanitizeSave('text')).toBeNull();
    expect(sanitizeSave(123)).toBeNull();
    expect(sanitizeSave([])).toBeNull();
  });

  it('nodeId 缺失或为空返回 null', () => {
    expect(sanitizeSave({ ...validSave(), nodeId: undefined })).toBeNull();
    expect(sanitizeSave({ ...validSave(), nodeId: '' })).toBeNull();
    expect(sanitizeSave({ ...validSave(), nodeId: 123 })).toBeNull();
  });

  it('数值非法（字符串 / NaN / Infinity）返回 null', () => {
    expect(sanitizeSave({ ...validSave(), care: '12' })).toBeNull();
    expect(sanitizeSave({ ...validSave(), care: Number.NaN })).toBeNull();
    expect(sanitizeSave({ ...validSave(), trust: Number.POSITIVE_INFINITY })).toBeNull();
    expect(sanitizeSave({ ...validSave(), trust: null })).toBeNull();
  });

  it('flags / unlockedEndings 容错：非数组置空、过滤非字符串、去重', () => {
    const cleaned = sanitizeSave({
      ...validSave(),
      flags: ['a', 1, null, 'a', '', 'b'],
      unlockedEndings: 'not-array',
    });
    expect(cleaned?.flags).toEqual(['a', 'b']);
    expect(cleaned?.unlockedEndings).toEqual([]);

    const cleaned2 = sanitizeSave({
      ...validSave(),
      flags: undefined,
      unlockedEndings: ['end_gentle', 'end_gentle', 42],
    });
    expect(cleaned2?.flags).toEqual([]);
    expect(cleaned2?.unlockedEndings).toEqual(['end_gentle']);
  });

  it('ts 非法时归零，负数 care/trust 保留', () => {
    const cleaned = sanitizeSave({ ...validSave(), ts: 'bad', care: -5, trust: -2 });
    expect(cleaned?.ts).toBe(0);
    expect(cleaned?.care).toBe(-5);
    expect(cleaned?.trust).toBe(-2);
  });
});

describe('存档解析 parseSave', () => {
  it('合法 JSON 解析成功', () => {
    expect(parseSave(JSON.stringify(validSave()))).toEqual(validSave());
  });

  it('损坏 JSON / 空值返回 null 而不抛错', () => {
    expect(parseSave('{bad json')).toBeNull();
    expect(parseSave('')).toBeNull();
    expect(parseSave(null)).toBeNull();
    expect(parseSave(undefined)).toBeNull();
    expect(parseSave('null')).toBeNull();
    expect(parseSave('[]')).toBeNull();
  });
});

describe('localStorage 读写（注入内存存储）', () => {
  it('writeSave → loadSave 往返一致，并使用约定键名', () => {
    const storage = createMemoryStorage();
    const data = validSave();
    expect(writeSave(data, storage)).toBe(true);
    expect(storage.getItem(SAVE_KEY)).toBe(JSON.stringify(data));
    expect(loadSave(storage)).toEqual(data);
  });

  it('没有存档时返回 null', () => {
    const storage = createMemoryStorage();
    expect(loadSave(storage)).toBeNull();
  });

  it('存档损坏时 loadSave 返回 null（不抛错）', () => {
    const storage = createMemoryStorage({ [SAVE_KEY]: '{broken' });
    expect(loadSave(storage)).toBeNull();
  });

  it('旧版本存档视为无效', () => {
    const storage = createMemoryStorage({
      [SAVE_KEY]: JSON.stringify({ ...validSave(), version: 0 }),
    });
    expect(loadSave(storage)).toBeNull();
  });

  it('clearSave 删除存档', () => {
    const storage = createMemoryStorage();
    writeSave(validSave(), storage);
    clearSave(storage);
    expect(loadSave(storage)).toBeNull();
    expect(storage.getItem(SAVE_KEY)).toBeNull();
  });

  it('存储抛异常（配额已满 / 隐私模式）时静默降级', () => {
    const throwing: StorageLike = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {
        throw new Error('quota exceeded');
      },
      removeItem() {
        throw new Error('denied');
      },
    };
    expect(writeSave(validSave(), throwing)).toBe(false);
    expect(loadSave(throwing)).toBeNull();
    expect(() => clearSave(throwing)).not.toThrow();
  });

  it('storage 为 null 时安全返回', () => {
    expect(writeSave(validSave(), null)).toBe(false);
    expect(loadSave(null)).toBeNull();
    expect(() => clearSave(null)).not.toThrow();
  });
});
