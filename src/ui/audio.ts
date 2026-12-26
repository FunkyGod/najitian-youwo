/**
 * 音频管理：
 * - 首次用户交互（点击 / 触摸 / 按键）后才尝试播放 BGM（浏览器自动播放策略）
 * - 音频文件缺失 / 解码失败时静默降级，不抛错、不重试
 * - 页面失焦 / 隐藏时暂停，回来时恢复
 */

const AUDIO_EXT = 'mp3';

function audioUrl(key: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base}assets/audio/${key}.${AUDIO_EXT}`;
}

export class AudioManager {
  private bgmAudio: HTMLAudioElement | null = null;
  private currentBgm: string | null = null;
  private pendingBgm: string | null = null;
  private unlocked = false;
  private failed = new Set<string>();
  private pausedByVisibility = false;
  private readonly bgmVolume = 0.55;
  private readonly sfxVolume = 0.7;

  /** 在首次用户交互时调用：解锁音频并播放等待中的 BGM */
  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.pendingBgm) {
      const key = this.pendingBgm;
      this.pendingBgm = null;
      this.startBgm(key);
    }
  }

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  getCurrentBgm(): string | null {
    return this.currentBgm;
  }

  /** 切换背景乐；同曲不重启。音频缺失时静默 */
  playBgm(key: string | null | undefined): void {
    if (!key) return;
    if (this.currentBgm === key && !this.failed.has(key)) {
      // 同曲：如果之前因失焦暂停，这里不主动恢复（由 focus/可见性处理）
      return;
    }
    this.currentBgm = key;
    if (this.failed.has(key)) return;
    if (!this.unlocked) {
      this.pendingBgm = key;
      return;
    }
    this.startBgm(key);
  }

  private startBgm(key: string): void {
    if (this.failed.has(key)) return;
    if (!this.bgmAudio) {
      this.bgmAudio = new Audio();
      this.bgmAudio.loop = true;
      this.bgmAudio.preload = 'auto';
      this.bgmAudio.volume = this.bgmVolume;
    }
    const audio = this.bgmAudio;
    audio.onerror = () => {
      this.failed.add(key);
      if (this.currentBgm === key) this.currentBgm = key;
    };
    try {
      audio.pause();
      audio.src = audioUrl(key);
      audio.currentTime = 0;
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // 自动播放被拒或加载失败：静默处理；下一次交互会再次尝试
          if (this.unlocked && this.currentBgm === key && !this.failed.has(key)) {
            this.pendingBgm = key;
          }
        });
      }
    } catch {
      this.failed.add(key);
    }
  }

  /** 播放一次性音效；缺失静默 */
  playSfx(key: string | null | undefined): void {
    if (!key || this.failed.has(key)) return;
    try {
      const audio = new Audio(audioUrl(key));
      audio.volume = this.sfxVolume;
      audio.onerror = () => {
        this.failed.add(key);
      };
      const p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(() => undefined);
    } catch {
      this.failed.add(key);
    }
  }

  /** 页面隐藏 / 失焦时暂停 */
  pause(): void {
    if (!this.bgmAudio) return;
    if (!this.bgmAudio.paused) {
      this.pausedByVisibility = true;
      try {
        this.bgmAudio.pause();
      } catch {
        /* ignore */
      }
    }
  }

  /** 页面恢复可见 / 聚焦时继续 */
  resume(): void {
    if (!this.unlocked || !this.bgmAudio || !this.currentBgm) return;
    if (this.failed.has(this.currentBgm)) return;
    if (this.bgmAudio.paused && this.pausedByVisibility) {
      this.pausedByVisibility = false;
      try {
        const p = this.bgmAudio.play();
        if (p && typeof p.catch === 'function') p.catch(() => undefined);
      } catch {
        /* ignore */
      }
    }
  }

  /** 静音 / 恢复（供调试） */
  setMuted(muted: boolean): void {
    if (this.bgmAudio) this.bgmAudio.muted = muted;
  }
}
