/**
 * 打字机：逐字显示文本；点击可立即显示全文（skip）。
 * 支持取消与并发保护：新文本开始时会取消上一段并让旧 Promise 结束。
 */
export interface TypewriterOptions {
  /** 每个字的间隔（毫秒），规格 18–28ms */
  speed?: number;
  /** 标点后的额外停顿倍率 */
  punctuationPause?: number;
}

const PUNCTUATION = /[，。！？…、；：,.!?;:—~～]/;

export class Typewriter {
  private readonly speed: number;
  private readonly punctuationPause: number;
  private el: HTMLElement | null = null;
  private chars: string[] = [];
  private index = 0;
  private timer: number | null = null;
  private resolver: (() => void) | null = null;
  private typing = false;

  constructor(options: TypewriterOptions = {}) {
    this.speed = options.speed ?? 22;
    this.punctuationPause = options.punctuationPause ?? 2.4;
  }

  get isTyping(): boolean {
    return this.typing;
  }

  /**
   * 开始逐字显示。instant=true 时（prefers-reduced-motion）立即显示全文。
   * 返回的 Promise 在全文显示完成（自然完成或 skip）时 resolve。
   */
  start(el: HTMLElement, text: string, opts: { instant?: boolean } = {}): Promise<void> {
    this.cancel();
    this.el = el;
    this.chars = Array.from(text);
    this.index = 0;
    el.textContent = '';

    if (opts.instant || this.chars.length === 0) {
      el.textContent = text;
      this.el = null;
      return Promise.resolve();
    }

    this.typing = true;
    return new Promise<void>((resolve) => {
      this.resolver = resolve;
      this.step();
    });
  }

  private step(): void {
    if (!this.typing || !this.el) return;
    if (this.index >= this.chars.length) {
      this.finish();
      return;
    }
    this.index += 1;
    this.el.textContent = this.chars.slice(0, this.index).join('');

    if (this.index >= this.chars.length) {
      this.finish();
      return;
    }

    const justTyped = this.chars[this.index - 1] ?? '';
    const delay = PUNCTUATION.test(justTyped) ? Math.round(this.speed * this.punctuationPause) : this.speed;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.step();
    }, delay);
  }

  /** 立即显示全文（正在打字时有效） */
  skip(): void {
    if (!this.typing) return;
    this.finish();
  }

  /** 完成当前段落：显示全文并 resolve */
  finish(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.el) this.el.textContent = this.chars.join('');
    this.typing = false;
    this.el = null;
    const resolve = this.resolver;
    this.resolver = null;
    if (resolve) resolve();
  }

  /** 取消当前打字（不保证显示全文）；旧 Promise 会被 resolve 以便调用方继续 */
  cancel(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    this.typing = false;
    const resolve = this.resolver;
    this.resolver = null;
    if (resolve) resolve();
    this.el = null;
    this.chars = [];
    this.index = 0;
  }
}
