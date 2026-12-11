import type { AudioSystem } from '../../engine/audio';
import { MUSIC, type TrackName } from './music';

const FADE_TIME = 0.6;

/**
 * Plays streamed music files from `music/<track>.<ext>` when they exist and
 * falls back to the built-in synth loops when they don't (e.g. the single-file
 * build, or a browser that can't decode the format).
 */
export class MusicPlayer {
  private current: TrackName | null = null;
  private element: HTMLAudioElement | null = null;
  private fading: HTMLAudioElement[] = [];
  private readonly failed = new Set<TrackName>();
  private unlocked = false;
  private muted = false;
  volume = 0.55;

  constructor(
    private readonly synth: AudioSystem,
    private readonly baseUrl = 'music/',
    private readonly extension = 'ogg',
  ) {}

  play(name: TrackName | null): void {
    if (name === this.current) return;
    this.current = name;
    if (this.element) {
      this.fading.push(this.element);
      this.element = null;
    }
    if (!name) {
      this.synth.music(null);
      return;
    }
    if (this.failed.has(name) || !canPlay(this.extension)) {
      this.synth.music(MUSIC[name]);
      return;
    }
    // Keep the synth quiet unless the file turns out to be unavailable.
    this.synth.music(null);
    const el = new Audio(`${this.baseUrl}${name}.${this.extension}`);
    el.loop = true;
    el.volume = 0;
    el.muted = this.muted;
    el.addEventListener('error', () => this.fallback(name, el));
    this.element = el;
    if (this.unlocked) this.start(el, name);
  }

  /** Call after the first user gesture; browsers block audio before that. */
  unlock(): void {
    this.unlocked = true;
    if (this.element && this.current && this.element.paused) this.start(this.element, this.current);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.element) this.element.muted = muted;
  }

  update(dt: number): void {
    const step = (this.volume * dt) / FADE_TIME;
    if (this.element && !this.element.paused) {
      this.element.volume = Math.min(this.volume, this.element.volume + step);
    }
    this.fading = this.fading.filter((el) => {
      el.volume = Math.max(0, el.volume - step);
      if (el.volume <= 0) {
        el.pause();
        return false;
      }
      return true;
    });
  }

  private start(el: HTMLAudioElement, name: TrackName): void {
    el.play().catch((err: unknown) => {
      // NotAllowedError means "no gesture yet": wait for unlock(). Anything else: use the synth.
      if (err instanceof DOMException && err.name === 'NotAllowedError') return;
      this.fallback(name, el);
    });
  }

  private fallback(name: TrackName, el: HTMLAudioElement): void {
    this.failed.add(name);
    if (this.element === el) {
      this.element = null;
      if (this.current === name) this.synth.music(MUSIC[name]);
    }
  }
}

function canPlay(ext: string): boolean {
  const type = ext === 'mp3' ? 'audio/mpeg' : `audio/${ext}`;
  try {
    return new Audio().canPlayType(type) !== '';
  } catch {
    return false;
  }
}
