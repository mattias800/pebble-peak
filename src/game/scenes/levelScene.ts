import type { Draw } from '../../engine/draw';
import { ScriptedInput } from '../../engine/input';
import { clamp, easeOutCubic } from '../../engine/math';
import { VIEW_H, VIEW_W } from '../../engine/renderer';
import type { Game } from '../game';
import { LEVELS, starfruitIds } from '../levels';
import type { LevelDef, LevelId } from '../levels/types';
import { WorldRenderer } from '../render/worldRenderer';
import { applyAttempt, recordClear } from '../save';
import { DialogueBox } from '../ui/dialogueBox';
import { drawHud, drawIris } from '../ui/hud';
import { MessageBox } from '../ui/messageBox';
import { World, type ExitKind } from '../world/world';
import { EndingScene } from './endingScene';
import { MapScene } from './mapScene';
import type { Scene } from './scene';

type Mode = 'card' | 'play' | 'dialogue' | 'message' | 'pause' | 'clear' | 'summit';

const PAUSE_OPTIONS = ['Resume', 'Retry', 'Return to map'] as const;
const CARD_TIME = 2.2;
const CLEAR_TIME = 4;

/** Plays one level: runs the world and layers story, messages, pause and results on top. */
export class LevelScene implements Scene {
  private readonly def: LevelDef;
  private readonly world: World;
  private readonly view: WorldRenderer;
  private readonly dialogue: DialogueBox;
  private readonly message = new MessageBox();
  private readonly idle = new ScriptedInput();
  private readonly autoWalk = new ScriptedInput().hold('right');
  private mode: Mode = 'card';
  private modeT = 0;
  private time = 0;
  private pauseIndex = 0;
  private exit: ExitKind = 'normal';
  private readonly berryIds: string[];
  private toast: { text: string; t: number } | null = null;

  constructor(
    private readonly game: Game,
    readonly levelId: LevelId,
  ) {
    this.def = LEVELS[levelId];
    this.world = new World(this.def, {
      switchOn: game.save.switchOn,
      savedBerries: new Set(game.save.berries),
      flags: new Set(game.save.flags),
    });
    this.view = new WorldRenderer(this.world, game.art);
    this.dialogue = new DialogueBox((s) => game.sound(s));
    this.berryIds = starfruitIds(this.def);
  }

  enter(): void {
    this.game.music(this.def.music);
  }

  private setMode(mode: Mode): void {
    this.mode = mode;
    this.modeT = 0;
  }

  update(dt: number): void {
    const input = this.game.input;
    this.time += dt;
    this.modeT += dt;
    if (this.toast) {
      this.toast.t -= dt;
      if (this.toast.t <= 0) this.toast = null;
    }

    switch (this.mode) {
      case 'card':
        this.world.update(dt, this.idle);
        if (this.modeT > CARD_TIME || (this.modeT > 0.5 && input.pressed('confirm'))) this.beginPlay();
        break;
      case 'play':
        if (input.pressed('pause')) {
          this.pauseIndex = 0;
          this.setMode('pause');
          this.game.sound('pause');
          break;
        }
        this.world.update(dt, input);
        this.game.save.time += dt;
        this.handleEvents();
        break;
      case 'dialogue':
      case 'summit':
        this.dialogue.update(dt, input);
        break;
      case 'message':
        this.message.update(dt, input);
        break;
      case 'pause':
        this.updatePause();
        break;
      case 'clear':
        this.world.update(dt, this.autoWalk);
        this.handleEvents();
        if (this.modeT > CLEAR_TIME || (this.modeT > 1.5 && input.pressed('confirm'))) this.finishLevel();
        break;
    }

    this.view.update(dt, this.time);
    for (const s of this.world.sounds) this.game.sound(s);
    this.world.sounds.length = 0;
  }

  private beginPlay(): void {
    const intro = this.def.intro;
    const flag = intro ? `seen:${intro}` : '';
    if (intro && !this.world.hasFlag(flag)) {
      this.world.setFlag(flag);
      this.playDialogue(intro);
    } else {
      this.setMode('play');
    }
  }

  private playDialogue(id: string, then: Mode = 'play', onDone?: () => void): void {
    this.setMode(then === 'play' ? 'dialogue' : then);
    this.dialogue.position = this.world.player.y - this.world.camY > VIEW_H * 0.55 ? 'top' : 'bottom';
    this.dialogue.start(id, () => {
      this.syncFlags();
      if (onDone) onDone();
      else this.setMode('play');
    });
  }

  private handleEvents(): void {
    const events = this.world.events.splice(0);
    for (const e of events) {
      switch (e.type) {
        case 'message':
          this.game.sound('message');
          this.setMode('message');
          this.message.open(e.text, () => this.setMode('play'));
          break;
        case 'dialogue':
          this.playDialogue(e.id);
          break;
        case 'berry':
          this.game.sound('berryGet');
          this.toast = { text: 'STARFRUIT!', t: 1.6 };
          break;
        case 'complete':
          this.exit = e.exit;
          this.game.sound('clear');
          this.game.music(null);
          this.setMode('clear');
          break;
        case 'summit':
          this.game.music('ending');
          this.playDialogue('summitEnd', 'summit', () => this.finishGame());
          break;
      }
    }
  }

  private updatePause(): void {
    const input = this.game.input;
    if (input.pressed('down') || input.pressed('up')) {
      this.pauseIndex = (this.pauseIndex + (input.pressed('down') ? 1 : PAUSE_OPTIONS.length - 1)) % PAUSE_OPTIONS.length;
      this.game.sound('select');
    }
    if (input.pressed('pause') && !input.pressed('confirm')) {
      this.setMode('play');
      return;
    }
    if (input.pressed('jump') || input.pressed('confirm')) {
      this.game.sound('confirm');
      const choice = PAUSE_OPTIONS[this.pauseIndex];
      if (choice === 'Resume') this.setMode('play');
      if (choice === 'Retry') {
        this.setMode('play');
        this.world.killPlayer();
      }
      if (choice === 'Return to map') this.leave();
    }
  }

  private syncFlags(): void {
    this.game.save.flags = [...this.world.options.flags];
  }

  private attemptResult() {
    return { berries: this.world.newBerries, coins: this.world.coins, deaths: this.world.deaths };
  }

  /** Quit without finishing: keep coins, deaths and starfruit. */
  private leave(): void {
    this.syncFlags();
    applyAttempt(this.game.save, this.attemptResult());
    this.game.persist();
    this.game.goto(() => new MapScene(this.game));
  }

  private finishLevel(): void {
    if (this.mode !== 'clear') return;
    this.setMode('pause');
    this.syncFlags();
    const save = this.game.save;
    recordClear(save, this.levelId, this.exit, this.attemptResult());
    if (this.levelId === 'grotto') save.switchOn = true;
    this.game.persist();
    this.game.goto(() => new MapScene(this.game));
  }

  private finishGame(): void {
    this.syncFlags();
    const save = this.game.save;
    recordClear(save, this.levelId, 'normal', this.attemptResult());
    save.finished = true;
    this.game.persist();
    this.game.goto(() => new EndingScene(this.game));
  }

  // ------------------------------------------------------------- drawing

  drawWorld(d: Draw): void {
    this.view.draw(d, this.time, { talking: this.dialogue.speaker === 'flick' ? 'flick' : null });
  }

  drawUI(d: Draw): void {
    const w = this.world;
    const save = this.game.save;
    const collected = this.berryIds.filter((id) => save.berries.includes(id) || w.newBerries.has(id)).length;
    drawHud(d, this.game.art, { coins: save.coins + w.coins, berries: collected, berriesTotal: this.berryIds.length, deaths: w.deaths }, this.time);

    this.drawWipes(d);

    if (this.toast) {
      const k = clamp(this.toast.t * 2, 0, 1);
      d.text(this.toast.text, VIEW_W / 2, 24 - (1 - k) * 4, { size: 8, align: 'center', color: '#ffb36b', shadow: '#000', alpha: k });
    }

    if (this.mode === 'card') this.drawCard(d);
    if (this.mode === 'clear') this.drawClear(d);
    if (this.mode === 'pause') this.drawPause(d);
    this.dialogue.draw(d, this.game.art, this.time);
    this.message.draw(d, this.time);
  }

  private drawWipes(d: Draw): void {
    const w = this.world;
    const death = w.deathInfo;
    const maxR = 220;
    if (death && death.t > World.DEATH_TIME * 0.5) {
      const k = (death.t - World.DEATH_TIME * 0.5) / (World.DEATH_TIME * 0.5);
      drawIris(d, death.x - w.camX, death.y - w.camY, maxR * (1 - easeOutCubic(Math.min(1, k))), VIEW_W, VIEW_H);
    } else if (!death && w.respawnTimer < World.RESPAWN_TIME) {
      const k = w.respawnTimer / World.RESPAWN_TIME;
      drawIris(d, w.player.cx - w.camX, w.player.cy - w.camY, maxR * easeOutCubic(k), VIEW_W, VIEW_H);
    }
  }

  private drawCard(d: Draw): void {
    const t = this.modeT;
    const a = t < 0.3 ? t / 0.3 : t > CARD_TIME - 0.4 ? Math.max(0, (CARD_TIME - t) / 0.4) : 1;
    d.alpha = a * 0.75;
    d.rect(0, 62, VIEW_W, 50, '#0b0b14');
    d.alpha = 1;
    d.text(this.def.subtitle.toUpperCase(), VIEW_W / 2, 70, { size: 6, align: 'center', color: '#c8c0e0', alpha: a });
    d.text(this.def.name, VIEW_W / 2, 84, { size: 12, align: 'center', color: '#ffffff', shadow: '#3a2a52', alpha: a });
  }

  private drawClear(d: Draw): void {
    const t = this.modeT;
    const slide = easeOutCubic(Math.min(1, t * 2));
    const title = this.exit === 'secret' ? 'SECRET EXIT!' : 'COURSE CLEAR!';
    d.alpha = 0.6 * slide;
    d.rect(0, 40, VIEW_W, 70, '#0b0b14');
    d.alpha = 1;
    d.text(title, VIEW_W / 2 + (1 - slide) * 200, 50, { size: 12, align: 'center', color: '#ffd23f', shadow: '#7a3a00' });
    if (t > 0.8) {
      const total = this.berryIds.length;
      const have = this.berryIds.filter((id) => this.game.save.berries.includes(id) || this.world.newBerries.has(id)).length;
      d.text(`COINS ${this.world.coins}`, VIEW_W / 2, 74, { size: 6, align: 'center', color: '#ffe08a' });
      if (total) d.text(`STARFRUIT ${have}/${total}`, VIEW_W / 2, 84, { size: 6, align: 'center', color: '#ffb36b' });
      d.text(`FALLS ${this.world.deaths}`, VIEW_W / 2, 94, { size: 6, align: 'center', color: '#f4f0ff' });
    }
  }

  private drawPause(d: Draw): void {
    d.alpha = 0.6;
    d.rect(0, 0, VIEW_W, VIEW_H, '#0b0b14');
    d.alpha = 1;
    d.text('PAUSED', VIEW_W / 2, 50, { size: 10, align: 'center', color: '#fff' });
    d.text(this.def.name, VIEW_W / 2, 66, { size: 6, align: 'center', color: '#c8c0e0' });
    PAUSE_OPTIONS.forEach((opt, i) => {
      const sel = i === this.pauseIndex;
      d.text(`${sel ? '> ' : '  '}${opt}`, VIEW_W / 2 - 50, 90 + i * 14, { size: 7, color: sel ? '#ffd23f' : '#d0d0e0' });
    });
  }
}
