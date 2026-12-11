import { AudioSystem } from '../engine/audio';
import { DeviceInput } from '../engine/input';
import { Renderer, VIEW_H, VIEW_W } from '../engine/renderer';
import { buildArt, type Art } from './art/art';
import { MusicPlayer } from './audio/musicPlayer';
import type { TrackName } from './audio/music';
import { SOUNDS, type SoundName } from './audio/sounds';
import { newSave, SaveStore, type SaveData } from './save';
import type { Scene } from './scenes/scene';

type SceneFactory = () => Scene;

const FADE_TIME = 0.3;

/**
 * Owns the shared services (rendering, input, audio, art, save data) and the
 * active scene, including fade transitions between scenes.
 */
export class Game {
  readonly renderer: Renderer;
  readonly input: DeviceInput;
  readonly art: Art;
  readonly store: SaveStore;
  save: SaveData;
  private readonly sfx: AudioSystem;
  private readonly musicPlayer: MusicPlayer;
  private muted = false;
  private muteToast = 0;

  private scene: Scene | null = null;
  private pending: SceneFactory | null = null;
  /** 0 = clear, 1 = black. */
  private fade = 1;
  private fadeDir: -1 | 0 | 1 = -1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas);
    this.input = new DeviceInput();
    this.art = buildArt();
    this.store = new SaveStore(safeLocalStorage());
    this.save = this.store.load() ?? newSave();
    this.sfx = new AudioSystem(SOUNDS);
    this.musicPlayer = new MusicPlayer(this.sfx);
    this.input.onFirstGesture = () => {
      this.sfx.unlock();
      this.musicPlayer.unlock();
    };
  }

  /** Switches scene with a fade through black. */
  goto(factory: SceneFactory, instant = false): void {
    if (instant || !this.scene) {
      this.scene = factory();
      this.scene.enter?.();
      this.fadeDir = -1;
      return;
    }
    this.pending = factory;
    this.fadeDir = 1;
  }

  sound(name: SoundName | string): void {
    this.sfx.play(name);
  }

  music(track: TrackName | null): void {
    this.musicPlayer.play(track);
  }

  persist(): void {
    this.store.save(this.save);
  }

  resetSave(): void {
    this.store.clear();
    this.save = newSave();
  }

  update(dt: number): void {
    this.input.poll();
    if (this.input.pressed('mute')) {
      this.muted = this.sfx.toggleMute();
      this.musicPlayer.setMuted(this.muted);
      this.muteToast = 1.5;
    }
    this.muteToast = Math.max(0, this.muteToast - dt);
    this.sfx.update();
    this.musicPlayer.update(dt);

    if (this.fadeDir !== 0) {
      this.fade += (this.fadeDir * dt) / FADE_TIME;
      if (this.fadeDir === 1 && this.fade >= 1) {
        this.fade = 1;
        if (this.pending) {
          this.scene = this.pending();
          this.pending = null;
          this.scene.enter?.();
        }
        this.fadeDir = -1;
      } else if (this.fadeDir === -1 && this.fade <= 0) {
        this.fade = 0;
        this.fadeDir = 0;
      }
    }
    // Scenes keep animating during the fade-in, but not while fading out.
    if (this.scene && this.fadeDir !== 1) this.scene.update(dt);
  }

  render(): void {
    const r = this.renderer;
    r.beginFrame();
    this.scene?.drawWorld(r.world);
    r.present();
    this.scene?.drawUI(r.ui);
    if (this.fade > 0) {
      r.ui.alpha = this.fade;
      r.ui.rect(0, 0, VIEW_W, VIEW_H, '#0b0b14');
      r.ui.alpha = 1;
    }
    if (this.muteToast > 0) {
      r.ui.text(this.muted ? 'SOUND OFF (M)' : 'SOUND ON (M)', VIEW_W - 4, VIEW_H - 10, {
        size: 5, align: 'right', color: '#fff', shadow: '#000', alpha: Math.min(1, this.muteToast * 2),
      });
    }
  }
}

function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
