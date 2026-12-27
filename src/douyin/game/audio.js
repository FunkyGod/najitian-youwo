// 离线音频管理：BGM 循环 + 一次性音效；仅使用包内 MP3，自动播放被拒时等待首次交互解锁
export class AudioManager {
  constructor() {
    this.bgm = null;
    this.current = null;
    this.pending = null;
    this.unlocked = false;
    this.failed = new Set();
    this.muted = false;
  }

  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.pending) {
      const key = this.pending;
      this.pending = null;
      this.startBgm(key);
    }
  }

  playBgm(key) {
    if (!key || this.failed.has(key)) return;
    if (this.current === key) {
      if (this.bgm && this.bgm.paused && this.unlocked) this.resume();
      return;
    }
    this.current = key;
    if (!this.unlocked) {
      this.pending = key;
      return;
    }
    this.startBgm(key);
  }

  startBgm(key) {
    if (this.failed.has(key)) return;
    try {
      if (this.bgm) {
        this.bgm.pause();
        this.bgm.src = '';
      }
      const a = new Audio(`assets/audio/${key}.mp3`);
      a.loop = true;
      a.volume = this.muted ? 0 : 0.55;
      a.onerror = () => {
        this.failed.add(key);
      };
      this.bgm = a;
      const p = a.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (this.unlocked && this.current === key && !this.failed.has(key)) this.pending = key;
        });
      }
    } catch (e) {
      this.failed.add(key);
    }
  }

  playSfx(key) {
    if (!key || this.failed.has(key)) return;
    try {
      const a = new Audio(`assets/audio/${key}.mp3`);
      a.volume = this.muted ? 0 : 0.7;
      a.onerror = () => {
        this.failed.add(key);
      };
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(() => undefined);
    } catch (e) {
      this.failed.add(key);
    }
  }

  pause() {
    if (this.bgm) {
      try {
        this.bgm.pause();
      } catch (e) {
        /* ignore */
      }
    }
  }

  resume() {
    if (!this.bgm || !this.current) return;
    try {
      const p = this.bgm.play();
      if (p && typeof p.catch === 'function') p.catch(() => undefined);
    } catch (e) {
      /* ignore */
    }
  }

  stop() {
    if (this.bgm) {
      try {
        this.bgm.pause();
        this.bgm.src = '';
      } catch (e) {
        /* ignore */
      }
      this.bgm = null;
    }
    this.current = null;
    this.pending = null;
  }

  borrow() {
    return this;
  }
}
